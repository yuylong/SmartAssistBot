import React from 'react';
import { Box, Typography } from '@mui/material';

// 轻量 Markdown 渲染：支持标题、粗体、斜体、行内代码、代码块、列表、换行
interface Props { content: string; }

function parseBlocks(text: string) {
  const lines = text.split(/\r?\n/);
  const blocks: { type: string; lang?: string; content: string }[] = [];
  let inCode = false; let codeLang = ''; let buf: string[] = [];
  for (const line of lines) {
    const fence = line.match(/^```(.*)/);
    if (fence) {
      if (!inCode) { inCode = true; codeLang = fence[1].trim(); buf = []; }
      else { blocks.push({ type:'code', lang: codeLang||'text', content: buf.join('\n') }); inCode=false; codeLang=''; buf=[]; }
      continue;
    }
    if (inCode) { buf.push(line); continue; }
    blocks.push({ type:'line', content: line });
  }
  if (inCode) blocks.push({ type:'code', lang: codeLang||'text', content: buf.join('\n') });
  return blocks;
}

function inlineFormat(text: string): React.ReactNode {
  const fr: React.ReactNode[] = []; let rest = text; let idx=0;
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^(]*?\*|_[^_]+_)/;
  while (rest.length) {
    const m = rest.match(pattern); if (!m) { fr.push(rest); break; }
    const before = rest.slice(0, m.index); if (before) fr.push(before);
    const token = m[0];
    if (token.startsWith('`')) fr.push(<Box key={idx++} component="code" sx={{ bgcolor:'grey.100', px:0.5, borderRadius:0.5, fontFamily:'monospace', fontSize:'0.85em' }}>{token.slice(1,-1)}</Box>);
    else if (token.startsWith('**')) fr.push(<Box key={idx++} component="strong" sx={{ fontWeight:600 }}>{token.slice(2,-2)}</Box>);
    else if (token.startsWith('*') && token.endsWith('*')) fr.push(<Box key={idx++} component="em" sx={{ fontStyle:'italic' }}>{token.slice(1,-1)}</Box>);
    else if (token.startsWith('_') && token.endsWith('_')) fr.push(<Box key={idx++} component="em" sx={{ fontStyle:'italic' }}>{token.slice(1,-1)}</Box>);
    else fr.push(token);
    rest = rest.slice((m.index||0) + token.length);
  }
  return fr.length===1? fr[0]: fr;
}

function renderLine(line: string, idx: number) {
  if (!line.trim()) return <div key={idx} style={{ height:6 }} />;
  const heading = line.match(/^(#{1,6})\s+(.*)$/);
  if (heading) {
    const level = heading[1].length; const text = heading[2];
    const variantMap: any = {1:'h5',2:'h6'}; // 简化
    return <Typography key={idx} variant={variantMap[level] || 'subtitle1'} sx={{ mt: level<=2?1.2:0.8, fontWeight: level<=2?600:500 }}>{inlineFormat(text)}</Typography>;
  }
  const ul = line.match(/^[-*+]\s+(.*)$/);
  if (ul) return <Box key={idx} sx={{ display:'flex', alignItems:'flex-start' }}><Box component="span" sx={{ width:14 }}>&bull;</Box><Box sx={{ flex:1 }}>{inlineFormat(ul[1])}</Box></Box>;
  const ol = line.match(/^\d+\.\s+(.*)$/);
  if (ol) return <Box key={idx} sx={{ display:'flex', alignItems:'flex-start' }}><Box component="span" sx={{ width:18 }}>{line.split('.')[0]}.</Box><Box sx={{ flex:1 }}>{inlineFormat(ol[1])}</Box></Box>;
  return <Typography key={idx} variant="body2" sx={{ whiteSpace:'pre-wrap' }}>{inlineFormat(line)}</Typography>;
}

const ChatMessageMarkdown: React.FC<Props> = ({ content }) => {
  const blocks = parseBlocks(content);
  return <Box sx={{ lineHeight:1.6 }}>{blocks.map((b,i)=> b.type==='code' ? (
    <Box key={i} sx={{ mt:1, mb:1 }}>
      <Box sx={{ bgcolor:'grey.900', color:'grey.100', fontFamily:'monospace', fontSize:13, p:1, borderRadius:1, overflowX:'auto' }}>
        {b.content.split(/\n/).map((l,li)=>(<div key={li}>{l}</div>))}
      </Box>
    </Box>
  ) : renderLine(b.content, i))}</Box>;
};

export default ChatMessageMarkdown;
