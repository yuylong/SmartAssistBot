import React, { useState, useEffect } from 'react';
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  useTheme,
  Card,
  CardContent,
  Divider,
  Switch,
  FormControlLabel,
  Grid,
} from '@mui/material';
import {
  AccountCircle,
  Chat as ChatIcon,
  Person as PersonIcon,
  Description as DocumentIcon,
  Token as TokenIcon,
  Dashboard as DashboardIcon,
  Logout as LogoutIcon,
} from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import DocumentManagement from '../Admin/DocumentManagement';
import TokenManagement from '../Admin/TokenManagement';
import ChatInterface from '../Chat/ChatInterface';
import UserManagement from '../Admin/UserManagement';
import DashboardOverview from './DashboardOverview';
import { chatAPI } from '../../services/api';
import { Add, Delete, Dashboard as DashboardSmallIcon } from '@mui/icons-material';
import { Tooltip, IconButton as MIconButton } from '@mui/material';

const DRAWER_WIDTH = 280;

const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [isConfigMode, setIsConfigMode] = useState(false);
  const [selectedMenuItem, setSelectedMenuItem] = useState('chat');
  interface ChatSession { id: number; title?: string; updatedAt: string; createdAt: string; }
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const loadSessions = async () => {
    try {
      const res = await chatAPI.listSessions();
      const list: ChatSession[] = res.data;
      setSessions(list);
      if (!currentSessionId && list.length) setCurrentSessionId(list[0].id);
    } catch {}
  };

  const createSession = async () => {
  const res = await chatAPI.createSession();
  await loadSessions();
  setCurrentSessionId(res.data.id);
  setSelectedMenuItem('chat');
  };

  const deleteSession = async (sid: number) => {
    if (!window.confirm('确定删除该会话及其所有消息？')) return;
    await chatAPI.deleteSession(sid);
    if (sid === currentSessionId) setCurrentSessionId(null);
    loadSessions();
  };
  const theme = useTheme();

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    handleClose();
  };

  const toggleConfigMode = () => {
    setIsConfigMode(!isConfigMode);
    setSelectedMenuItem(isConfigMode ? 'chat' : 'users');
  };

  const menuItemsConfig = [
    { id: 'users', label: '用户管理', icon: <PersonIcon /> },
    { id: 'documents', label: '文档管理', icon: <DocumentIcon /> },
    { id: 'tokens', label: 'Token配置', icon: <TokenIcon /> },
    { id: 'dashboard', label: '仪表板', icon: <DashboardIcon /> },
  ];

  const currentSessionTitle = sessions.find((s: ChatSession)=>s.id===currentSessionId)?.title || null;
  const renderContent = () => {
    if (isConfigMode) {
      switch (selectedMenuItem) {
        case 'users': return <UserManagement />;
        case 'documents': return <DocumentManagement />;
        case 'tokens': return <TokenManagement />;
        case 'dashboard': return <DashboardOverview />;
        default: return null;
      }
    }
    if (selectedMenuItem === 'dashboard') return <DashboardOverview />;
  return <ChatInterface sessionId={currentSessionId} sessionTitle={currentSessionTitle} onSessionUpdated={(s: ChatSession)=>setSessions((prev: ChatSession[])=>prev.map((p: ChatSession)=>p.id===s.id?s:p))} disabled={!currentSessionId} />;
  };

  // 初次加载和切换出管理模式后加载会话
  useEffect(() => { if (!isConfigMode) loadSessions(); }, [isConfigMode]);

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed" sx={{ zIndex: theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            智能客服问答系统
          </Typography>
          
          {user?.userType === 'admin' && (
            <FormControlLabel
              control={
                <Switch
                  checked={isConfigMode}
                  onChange={toggleConfigMode}
                  color="secondary"
                />
              }
              label="管理模式"
              sx={{ mr: 2 }}
            />
          )}

          <IconButton
            size="large"
            aria-label="account of current user"
            aria-controls="menu-appbar"
            aria-haspopup="true"
            onClick={handleMenu}
            color="inherit"
          >
            <AccountCircle />
          </IconButton>
          <Menu
            id="menu-appbar"
            anchorEl={anchorEl}
            anchorOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
            keepMounted
            transformOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
            open={Boolean(anchorEl)}
            onClose={handleClose}
          >
            <MenuItem onClick={handleClose}>
              <Typography>{user?.username}</Typography>
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout}>
              <LogoutIcon sx={{ mr: 1 }} />
              退出登录
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            display:'flex',
            flexDirection:'column'
          },
        }}
      >
        <Toolbar />
        {/* 单列菜单 */}
        <Box sx={{ flex:1, overflow:'hidden', display:'flex', flexDirection:'column' }}>
          {!isConfigMode ? (
            <>
              <List dense sx={{ pt:0, flex:1, overflowY:'auto' }}>
                <ListItem button onClick={createSession} sx={{ bgcolor:'action.hover', mb:0.5 }}>
                  <ListItemIcon><Add /></ListItemIcon>
                  <ListItemText primary="新建会话" />
                </ListItem>
                {sessions.map((s: ChatSession) => (
                  <ListItem key={s.id} button selected={currentSessionId===s.id && selectedMenuItem==='chat'}
                    onClick={()=>{setCurrentSessionId(s.id); setSelectedMenuItem('chat');}}
                    onDoubleClick={()=>{setEditingId(s.id); setEditingValue(s.title || '');}}
                    secondaryAction={
                      <Tooltip title="删除"><MIconButton edge="end" size="small" onClick={(e: React.MouseEvent)=>{e.stopPropagation(); deleteSession(s.id);}}><Delete fontSize="small" /></MIconButton></Tooltip>
                    }>
                    {editingId === s.id ? (
                      <Box component="form" onSubmit={(e: React.FormEvent)=>{e.preventDefault(); chatAPI.updateSession(s.id, editingValue.trim() || ''); setEditingId(null); setTimeout(loadSessions, 100);}} sx={{ width:'100%' }}>
                        <input autoFocus value={editingValue} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setEditingValue(e.target.value)}
                          onBlur={()=>{ if(editingValue!==s.title){ chatAPI.updateSession(s.id, editingValue.trim() || ''); setTimeout(loadSessions, 100);} setEditingId(null); }}
                          onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>)=>{ if(e.key==='Escape'){ setEditingId(null); setEditingValue(''); } }}
                          style={{ width:'100%', fontSize:14, padding:'2px 4px', border:'1px solid #ccc', borderRadius:4 }} />
                        <Box sx={{ fontSize:10, color:'text.secondary', mt:0.5 }}>回车保存 / Esc 取消</Box>
                      </Box>
                    ) : (
                      <ListItemText primary={s.title || '（未命名）'} secondary={new Date(s.updatedAt).toLocaleTimeString()} primaryTypographyProps={{ noWrap:true }} />
                    )}
                  </ListItem>
                ))}
                {!sessions.length && <ListItem><ListItemText primary="暂无会话" /></ListItem>}
              </List>
              <Box sx={{ borderTop:'1px solid', borderColor:'divider' }}>
                <List dense sx={{ py:0 }}>
                  <ListItem button onClick={()=>setSelectedMenuItem('dashboard')} selected={selectedMenuItem==='dashboard'}>
                    <ListItemIcon><DashboardSmallIcon /></ListItemIcon>
                    <ListItemText primary="仪表盘" />
                  </ListItem>
                </List>
                <Box sx={{ px:1, pb:1, textAlign:'center', fontSize:12, color:'text.secondary' }}>©2025</Box>
              </Box>
            </>
          ) : (
            <>
              <List dense sx={{ flex:1, overflowY:'auto' }}>
                {menuItemsConfig.map(item => (
                  <ListItem key={item.id} button onClick={()=>setSelectedMenuItem(item.id)} selected={selectedMenuItem===item.id}>
                    <ListItemIcon>{item.icon}</ListItemIcon>
                    <ListItemText primary={item.label} />
                  </ListItem>
                ))}
              </List>
              <Box sx={{ px:1, pb:1, textAlign:'center', fontSize:12, color:'text.secondary', borderTop:'1px solid', borderColor:'divider' }}>©2025</Box>
            </>
          )}
        </Box>
      </Drawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          bgcolor: 'background.default',
          p: 3,
        }}
      >
        <Toolbar />
  {renderContent()}
      </Box>
    </Box>
  );
};

export default Dashboard;
