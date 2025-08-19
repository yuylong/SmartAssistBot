import React, { useEffect, useState } from 'react';
import { Box, Grid, Card, CardContent, Typography, Chip, CircularProgress, List, ListItem, ListItemText, Divider, Tooltip, Stack } from '@mui/material';
import { systemAPI } from '../../services/api';

interface SummaryData {
  systemStatus: string;
  userSessionCount: number;
  userMessageCount: number;
  documentCount: number;
  userCount?: number;
  tokenCount?: number;
  activeToken?: string | null;
  activeTokenLastUsed?: string | null;
  totalChatSessions?: number;
  totalChatMessages?: number;
  recentDocuments?: any[];
}

const StatCard: React.FC<{ title: string; value: React.ReactNode; desc?: string; color?: string; }> = ({ title, value, desc, color }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      <Typography variant="subtitle2" color="text.secondary">{title}</Typography>
      <Typography variant="h5" sx={{ my: 1, color }}>{value}</Typography>
      {desc && <Typography variant="caption" color="text.secondary">{desc}</Typography>}
    </CardContent>
  </Card>
);

const DashboardOverview: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<SummaryData | null>(null);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await systemAPI.getDashboardSummary();
      setData(res.data);
    } catch (e: any) {
      setError(e?.response?.data?.error || '加载统计失败');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}><CircularProgress /></Box>;
  }
  if (error) {
    return <Box sx={{ p: 2 }}><Typography color='error'>{error}</Typography></Box>;
  }
  if (!data) return null;

  const isAdmin = data.userCount !== undefined;
  const recentDocs = data.recentDocuments || [];

  return (
    <Box>
      <Grid container spacing={2}>
        <Grid item xs={6} md={3}><StatCard title='系统状态' value={<Chip size='small' color={data.systemStatus === 'active' ? 'success' : 'warning'} label={data.systemStatus === 'active' ? '运行中' : '维护'} />} /></Grid>
        <Grid item xs={6} md={3}><StatCard title='我的会话数' value={data.userSessionCount} /></Grid>
        <Grid item xs={6} md={3}><StatCard title='我的消息数' value={data.userMessageCount} /></Grid>
        <Grid item xs={6} md={3}><StatCard title='文档总数' value={data.documentCount} /></Grid>
        {isAdmin && <>
          <Grid item xs={6} md={3}><StatCard title='用户总数' value={data.userCount!} /></Grid>
          <Grid item xs={6} md={3}><StatCard title='Token数量' value={data.tokenCount!} /></Grid>
            <Grid item xs={6} md={3}><StatCard title='聊天会话总数' value={data.totalChatSessions!} /></Grid>
          <Grid item xs={6} md={3}><StatCard title='聊天消息总数' value={data.totalChatMessages!} /></Grid>
          <Grid item xs={12} md={6}><StatCard title='当前激活Token' value={data.activeToken || '无'} desc={data.activeTokenLastUsed ? `最近使用: ${new Date(data.activeTokenLastUsed).toLocaleString()}` : '尚未使用'} /></Grid>
        </>}
        <Grid item xs={12} md={isAdmin ? 6 : 12}>
          <Card>
            <CardContent>
              <Stack direction='row' justifyContent='space-between' alignItems='center'>
                <Typography variant='subtitle2' color='text.secondary'>最近文档</Typography>
                <Typography variant='caption' color='text.secondary'>最新 5 条</Typography>
              </Stack>
              <List dense>
                {recentDocs.length ? recentDocs.map((d: any) => (
                  <React.Fragment key={d.id}>
                    <ListItem>
                      <ListItemText primary={<Tooltip title={d.name}><span>{d.name}</span></Tooltip>} secondary={new Date(d.createdAt).toLocaleString()} />
                      <Chip size='small' label={d.type === 'file' ? '文件' : 'URL'} color={d.type === 'file' ? 'primary' : 'secondary'} />
                    </ListItem>
                    <Divider component='li' />
                  </React.Fragment>
                )) : <ListItem><ListItemText primary='暂无文档' /></ListItem>}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default DashboardOverview;
