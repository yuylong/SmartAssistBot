import React, { useEffect, useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Tooltip,
  Chip,
  Alert,
  Stack,
  CircularProgress,
  Snackbar,
  Switch,
  FormControlLabel
} from '@mui/material';
import { CheckCircle, Delete, ContentCopy, Add, Refresh } from '@mui/icons-material';
import { tokenAPI } from '../../services/api';

interface AIToken {
  id: number;
  name: string;
  token: string;
  isActive: boolean;
  createdAt: string;
  lastUsed?: string | null;
}

const maskToken = (val: string) => {
  if (!val) return '';
  if (val.length <= 10) return val.replace(/.(?=.{4})/g, '*');
  return `${val.slice(0, 6)}***${val.slice(-4)}`;
};

const TokenManagement: React.FC = () => {
  const [tokens, setTokens] = useState<AIToken[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', token: '', activate: true });
  const [error, setError] = useState('');
  const [snackbar, setSnackbar] = useState<{open: boolean; message: string; severity: 'success'|'error'|'info'}>({open:false,message:'',severity:'success'});
  const activeId = useMemo(() => tokens.find(t => t.isActive)?.id, [tokens]);

  const loadTokens = async () => {
    setLoading(true);
    try {
      const res = await tokenAPI.getTokens();
      setTokens(res.data);
    } catch (e:any) {
      setError(e?.response?.data?.error || '加载 Token 列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTokens(); }, []);

  const openCreate = () => {
    setForm({ name: '', token: '', activate: true });
    setError('');
    setDialogOpen(true);
  };

  const handleCreate = async () => {
    if (!form.name.trim() || !form.token.trim()) {
      setError('名称与 Token 必填');
      return;
    }
    setLoading(true);
    try {
      const res = await tokenAPI.createToken({ name: form.name.trim(), token: form.token.trim() });
      if (form.activate) {
        await tokenAPI.updateTokenStatus(res.data.id, true);
      }
      await loadTokens();
      setDialogOpen(false);
      setSnackbar({open:true, message:'创建成功', severity:'success'});
    } catch (e:any) {
      setError(e?.response?.data?.error || '创建失败');
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (tok: AIToken) => {
    if (tok.isActive) return;
    setLoading(true);
    try {
      await tokenAPI.updateTokenStatus(tok.id, true);
      await loadTokens();
      setSnackbar({open:true, message:'已设为激活 Token', severity:'success'});
    } catch (e:any) {
      setSnackbar({open:true, message: e?.response?.data?.error || '激活失败', severity:'error'});
    } finally { setLoading(false); }
  };

  const handleDeactivate = async () => {
    if (!activeId) return;
    setLoading(true);
    try {
      await tokenAPI.updateTokenStatus(activeId, false);
      await loadTokens();
      setSnackbar({open:true, message:'已取消激活', severity:'success'});
    } catch (e:any) {
      setSnackbar({open:true, message: e?.response?.data?.error || '操作失败', severity:'error'});
    } finally { setLoading(false); }
  };

  const handleDelete = async (tok: AIToken) => {
    if (!window.confirm(`确定删除 Token: ${tok.name}?`)) return;
    setLoading(true);
    try {
      await tokenAPI.deleteToken(tok.id);
      await loadTokens();
      setSnackbar({open:true, message:'删除成功', severity:'success'});
    } catch (e:any) {
      setSnackbar({open:true, message: e?.response?.data?.error || '删除失败', severity:'error'});
    } finally { setLoading(false); }
  };

  const copyToken = (val: string) => {
    navigator.clipboard.writeText(val).then(() => {
      setSnackbar({open:true, message:'已复制到剪贴板', severity:'info'});
    });
  };

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">DeepSeek API Token 管理</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Refresh />} disabled={loading} onClick={loadTokens}>刷新</Button>
          <Button variant="contained" startIcon={<Add />} onClick={openCreate}>新增 Token</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}

      <Paper sx={{ mb:2, p:2, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <Typography variant="body2">当前激活 Token：{activeId ? tokens.find(t=>t.id===activeId)?.name : '无'}</Typography>
        <FormControlLabel control={<Switch checked={!!activeId} onChange={e => e.target.checked ? undefined : handleDeactivate()} />} label={activeId ? '点击关闭激活' : '未激活'} />
      </Paper>

      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>名称</TableCell>
              <TableCell>Token</TableCell>
              <TableCell>状态</TableCell>
              <TableCell>最近使用</TableCell>
              <TableCell>创建时间</TableCell>
              <TableCell align="right">操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tokens.map(t => (
              <TableRow key={t.id} hover selected={t.isActive}>
                <TableCell>{t.name}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="body2" sx={{ fontFamily:'monospace' }}>{maskToken(t.token)}</Typography>
                    <Tooltip title="复制完整 Token">
                      <IconButton size="small" onClick={()=>copyToken(t.token)}>
                        <ContentCopy fontSize="inherit" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
                <TableCell>
                  {t.isActive ? <Chip label="激活" color="success" size="small" icon={<CheckCircle />} /> : <Chip label="未激活" size="small" />}
                </TableCell>
                <TableCell>{t.lastUsed ? new Date(t.lastUsed).toLocaleString() : '-'}</TableCell>
                <TableCell>{new Date(t.createdAt).toLocaleDateString()}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button size="small" variant="outlined" disabled={t.isActive} onClick={()=>handleActivate(t)}>设为激活</Button>
                    <IconButton size="small" color="error" onClick={()=>handleDelete(t)}>
                      <Delete fontSize="small" />
                    </IconButton>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {tokens.length===0 && !loading && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py:6, color:'text.secondary' }}>
                  暂无 Token，请点击“新增 Token”
                </TableCell>
              </TableRow>
            )}
            {loading && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py:4 }}>
                  <CircularProgress size={28} />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={()=>setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>新增 Token</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}
          <TextField
            label="名称"
            fullWidth
            margin="dense"
            value={form.name}
            onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setForm((f: typeof form) => ({...f,name:e.target.value}))}
          />
          <TextField
            label="API Key"
            fullWidth
            margin="dense"
            value={form.token}
            onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setForm((f: typeof form) => ({...f,token:e.target.value}))}
            placeholder="粘贴 DeepSeek API Key"
          />
          <FormControlLabel
            control={<Switch checked={form.activate} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setForm((f: typeof form) => ({...f,activate:e.target.checked}))} />}
            label="创建后立即设为激活"
            sx={{ mt:1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={()=>setDialogOpen(false)}>取消</Button>
          <Button onClick={handleCreate} disabled={loading}>{loading? '保存中...' : '保存'}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
  onClose={()=>setSnackbar((s: typeof snackbar) => ({...s,open:false}))}
        message={snackbar.message}
      />
    </Box>
  );
};

export default TokenManagement;
