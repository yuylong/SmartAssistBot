import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Box, Typography, TextField, Button, Divider, CircularProgress, Paper, Stack, IconButton } from '@mui/material';
import StopIcon from '@mui/icons-material/Stop';
import { Send } from '@mui/icons-material';
import { chatAPI, systemAPI } from '../../services/api';
import ChatMessageMarkdown from './ChatMessageMarkdown';

interface ChatMessage { id: string; content: string; sender: 'user' | 'ai'; timestamp: string; }
interface ChatInterfaceProps {
  sessionId: number | null;
  sessionTitle?: string | null;
  onSessionUpdated?: (session: any) => void;
  disabled?: boolean; // 当无会话时禁用输入
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ sessionId, sessionTitle, onSessionUpdated, disabled }: ChatInterfaceProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const aiMsgIdRef = useRef<string | null>(null);
  const [systemStatus, setSystemStatus] = useState<'active'|'maintenance'|null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadMessages = useCallback(async (sid: number) => {
    setLoading(true);
    try {
      const res = await chatAPI.getMessages(sid);
      setMessages(res.data);
    } catch {}
    finally { setLoading(false); setTimeout(scrollToBottom, 50); }
  }, []);

  const sendMessage = async () => {
    if (!input.trim() || !sessionId || systemStatus === 'maintenance') return;
    const text = input.trim();
    setInput('');
    setSending(true);
    try {
      // 先把用户消息插入
      const tempUser: ChatMessage = { id: `temp-${Date.now()}`, content: text, sender: 'user', timestamp: new Date().toISOString() };
  setMessages((prev: ChatMessage[]) => [...prev, tempUser]);
      setTimeout(scrollToBottom, 30);

      setStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const resp = await chatAPI.streamMessage(sessionId, text);
      if (!resp.body) throw new Error('No stream body');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let stopped = false;
      const appendDelta = (delta: string) => {
        if (!aiMsgIdRef.current) {
          aiMsgIdRef.current = `ai-${Date.now()}`;
          const newAi: ChatMessage = { id: aiMsgIdRef.current, content: '', sender: 'ai', timestamp: new Date().toISOString() };
          setMessages((prev: ChatMessage[]) => [...prev, newAi]);
        }
        setMessages((prev: ChatMessage[]) => prev.map(m => m.id === aiMsgIdRef.current ? { ...m, content: m.content + delta } : m));
        setTimeout(scrollToBottom, 10);
      };
      const processLine = (line: string) => {
        if (line.startsWith('data:')) {
          const raw = line.slice(5).trim();
          try {
            const obj = JSON.parse(raw);
            if (obj.delta) appendDelta(obj.delta);
          } catch {}
        } else if (line.startsWith('event: done')) {
          // ignore, final handled
        } else if (line.startsWith('event: saved')) {
          // saved event delivers final message structure
        }
      };
      let buffer = '';
      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;
        const parts = buffer.split(/\n\n/);
        buffer = parts.pop() || '';
        for (const part of parts) {
          part.split('\n').forEach(processLine);
        }
      }
    } catch (e) {
      setInput(text); // 回滚
    } finally {
      setSending(false);
      setStreaming(false);
      aiMsgIdRef.current = null;
      abortRef.current = null;
    }
  };

  const stopStreaming = () => {
    if (abortRef.current) {
      try { abortRef.current.abort(); } catch {}
      abortRef.current = null;
    }
    setStreaming(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  useEffect(() => { systemAPI.getStatus().then((r:any)=>setSystemStatus(r.data.status)); }, []);
  useEffect(() => { if (sessionId) loadMessages(sessionId); else setMessages([]); }, [sessionId, loadMessages]);
  useEffect(scrollToBottom, [messages.length]);

  return (
    <Paper sx={{ flex:1, display:'flex', flexDirection:'column', p:2, height: 'calc(100vh - 120px)' }}>
        <Stack direction="row" spacing={2} alignItems="center" mb={1}>
          <Typography variant="h6" sx={{ flex:1 }}>{sessionTitle || '新会话'}</Typography>
          {systemStatus === 'maintenance' && <Typography color="warning.main" variant="body2">系统维护中，暂不可发送</Typography>}
        </Stack>
        <Divider />
        <Box sx={{ flex:1, overflowY:'auto', py:2 }}>
          {loading && <Box sx={{ textAlign:'center', mt:4 }}><CircularProgress size={32} /></Box>}
          {!loading && messages.map((m: ChatMessage) => (
            <Box key={m.id} sx={{ mb:2, display:'flex', justifyContent: m.sender==='user' ? 'flex-end':'flex-start' }}>
              <Box sx={{ maxWidth:'70%', p:1.2, borderRadius:2, bgcolor: m.sender==='user' ? 'primary.main':'grey.100', color: m.sender==='user' ? 'primary.contrastText':'text.primary', boxShadow:1 }}>
                {m.sender==='ai' ? (
                  <ChatMessageMarkdown content={m.content} />
                ) : (
                  <Typography variant="body2" sx={{ whiteSpace:'pre-wrap' }}>{m.content}</Typography>
                )}
                <Typography variant="caption" sx={{ opacity:0.6, display:'block', mt:0.5 }}>{new Date(m.timestamp).toLocaleTimeString()}</Typography>
              </Box>
            </Box>
          ))}
          <div ref={endRef} />
          {!messages.length && !loading && <Typography variant="body2" color="text.secondary" sx={{ mt:4, textAlign:'center' }}>开始新的提问吧。</Typography>}
        </Box>
        <Divider />
  <Box component="form" onSubmit={(e: React.FormEvent)=>{e.preventDefault(); sendMessage();}} sx={{ mt:1, display:'flex', gap:1 }}>
          <TextField
            fullWidth
            placeholder={systemStatus==='maintenance' ? '系统维护中...' : '输入你的问题，Enter 发送'}
            value={input}
            onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={systemStatus==='maintenance' || sending || !sessionId || disabled}
            multiline
            maxRows={4}
          />
          {streaming && (
            <IconButton color="warning" onClick={stopStreaming} title="停止生成" disabled={!streaming}>
              <StopIcon />
            </IconButton>
          )}
          <Button variant="contained" endIcon={<Send />} disabled={sending || !input.trim() || systemStatus==='maintenance' || !sessionId || disabled || streaming} onClick={sendMessage}>{sending ? '发送中' : '发送'}</Button>
        </Box>
        {!sessionId && <Box sx={{ mt:1, fontSize:12, color:'text.secondary' }}>请先创建一个会话。</Box>}
      </Paper>
  );
};

export default ChatInterface;
