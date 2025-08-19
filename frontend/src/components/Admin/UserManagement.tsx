import React, { useEffect, useState } from 'react';
import {
  Box, Paper, Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  Button, Typography, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, IconButton, Stack, Alert, Tooltip, Chip
} from '@mui/material';
import { Add, Delete, Edit, Refresh, Key } from '@mui/icons-material';
import { userAPI } from '../../services/api';

interface UserRow {
  id: number;
  username: string;
  displayName: string;
  email: string;
  userType: 'admin' | 'user';
  createdAt: string;
}

type DialogMode = 'create' | 'edit' | 'password';

const emptyForm = { username: '', displayName: '', email: '', userType: 'user' as 'user' | 'admin', password: '' };

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<DialogMode>('create');
  const [form, setForm] = useState({...emptyForm});
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);

  const loadUsers = async () => {
    setLoading(true); setError('');
    try {
      const res = await userAPI.getUsers();
      setUsers(res.data);
    } catch (e:any) {
      setError(e?.response?.data?.error || '加载用户失败');
    } finally { setLoading(false); }
  };

  useEffect(() => { loadUsers(); }, []);

  const openCreate = () => { setDialogMode('create'); setForm({...emptyForm}); setEditingUser(null); setDialogOpen(true); setError(''); };
  const openEdit = (u: UserRow) => { setDialogMode('edit'); setEditingUser(u); setForm({ username: u.username, displayName: u.displayName, email: u.email, userType: u.userType, password: '' }); setDialogOpen(true); setError(''); };
  const openPassword = (u: UserRow) => { setDialogMode('password'); setEditingUser(u); setForm({ username: u.username, displayName: u.displayName, email: u.email, userType: u.userType, password: '' }); setDialogOpen(true); setError(''); };
  const closeDialog = () => { setDialogOpen(false); setEditingUser(null); setForm({...emptyForm}); };

  const handleChange = (field: keyof typeof form, value: string) => { setForm((prev: typeof form) => ({ ...prev, [field]: value })); };

  const submit = async () => {
    setError('');
    try {
      if (dialogMode === 'create') {
        if (!form.username.trim() || !form.password.trim()) { setError('用户名和密码必填'); return; }
        const payload = { username: form.username.trim(), displayName: form.displayName.trim() || form.username.trim(), email: form.email.trim(), userType: form.userType, password: form.password.trim() };
        const res = await userAPI.createUser(payload);
        setUsers((prev: UserRow[]) => [...prev, res.data]); closeDialog();
      } else if (dialogMode === 'edit' && editingUser) {
        const payload: any = { displayName: form.displayName.trim(), email: form.email.trim(), userType: editingUser.username === 'admin' ? 'admin' : form.userType };
        if (form.password.trim()) payload.password = form.password.trim();
        const res = await userAPI.updateUser(editingUser.id, payload);
        setUsers((prev: UserRow[]) => prev.map((u: UserRow) => u.id === editingUser.id ? res.data : u)); closeDialog();
      } else if (dialogMode === 'password' && editingUser) {
        if (!form.password.trim()) { setError('新密码不能为空'); return; }
        const payload: any = { displayName: editingUser.displayName, email: editingUser.email, userType: editingUser.userType, password: form.password.trim() };
        await userAPI.updateUser(editingUser.id, payload); closeDialog();
      }
    } catch (e:any) { setError(e?.response?.data?.error || '操作失败'); }
  };

  const deleteUser = async (u: UserRow) => {
    if (u.username === 'admin') return;
    if (!window.confirm(`确定删除用户 ${u.username}?`)) return;
    try { await userAPI.deleteUser(u.id); setUsers((prev: UserRow[]) => prev.filter((x: UserRow) => x.id !== u.id)); }
    catch (e:any) { setError(e?.response?.data?.error || '删除失败'); }
  };

  const dialogTitle = dialogMode === 'create' ? '创建用户' : dialogMode === 'edit' ? '编辑用户' : '修改密码';

  return (
    <Box sx={{ p:3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">用户管理</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Refresh />} disabled={loading} onClick={loadUsers}>刷新</Button>
          <Button variant="contained" startIcon={<Add />} onClick={openCreate}>新建用户</Button>
        </Stack>
      </Stack>
      {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>用户名</TableCell>
              <TableCell>显示名称</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>类型</TableCell>
              <TableCell>注册时间</TableCell>
              <TableCell align="right">操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((u: UserRow) => (
              <TableRow key={u.id} hover>
                <TableCell>{u.username}</TableCell>
                <TableCell>{u.displayName}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell><Chip size="small" label={u.userType === 'admin' ? '管理员' : '普通用户'} color={u.userType === 'admin' ? 'primary' : 'default'} /></TableCell>
                <TableCell>{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Tooltip title="编辑"><span><IconButton size="small" onClick={()=>openEdit(u)}><Edit fontSize="small" /></IconButton></span></Tooltip>
                    <Tooltip title="修改密码"><IconButton size="small" onClick={()=>openPassword(u)}><Key fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title={u.username==='admin' ? '不能删除 admin' : '删除'}>
                      <span><IconButton size="small" color="error" disabled={u.username==='admin'} onClick={()=>deleteUser(u)}><Delete fontSize="small" /></IconButton></span>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!users.length && !loading && (<TableRow><TableCell colSpan={6} align="center" sx={{ py:5, color:'text.secondary' }}>暂无用户</TableCell></TableRow>)}
            {loading && (<TableRow><TableCell colSpan={6} align="center" sx={{ py:5 }}>加载中...</TableCell></TableRow>)}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{dialogTitle}</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}
          {(dialogMode === 'create' || dialogMode === 'edit') && (
            <>
              <TextField label="用户名" fullWidth margin="dense" disabled={dialogMode !== 'create'} value={form.username} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>handleChange('username', e.target.value)} />
              <TextField label="显示名称" fullWidth margin="dense" value={form.displayName} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>handleChange('displayName', e.target.value)} />
              <TextField label="邮箱" type="email" fullWidth margin="dense" value={form.email} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>handleChange('email', e.target.value)} />
              <TextField label="用户类型" select fullWidth margin="dense" value={form.userType} disabled={editingUser?.username==='admin'} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>handleChange('userType', e.target.value)}>
                <MenuItem value="user">普通用户</MenuItem>
                <MenuItem value="admin">管理员</MenuItem>
              </TextField>
            </>
          )}
          <TextField label={dialogMode==='password' ? '新密码' : '密码 (留空则不修改)'} type="password" fullWidth margin="dense" value={form.password} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>handleChange('password', e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>取消</Button>
          <Button onClick={submit} variant="contained">确定</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default UserManagement;
