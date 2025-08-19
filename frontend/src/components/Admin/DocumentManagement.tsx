import React, { useState, useEffect } from 'react';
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
  Chip,
  IconButton,
  Alert,
  Input
} from '@mui/material';
import { Edit, Delete, Download, Link, Upload } from '@mui/icons-material';
import { documentAPI } from '../../services/api';
import axios from 'axios';

interface Document {
  id: number;
  name: string;
  type: 'file' | 'url';
  priority: number;
  size?: number;
  url?: string;
  createdAt: string;
}

const DocumentManagement: React.FC = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<'file' | 'url'>('file');
  const [editingDoc, setEditingDoc] = useState<Document | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    url: '',
    priority: 1,
    file: null as File | null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const MAX_SIZE_MB = 16; // 与后端 MAX_CONTENT_LENGTH 对齐
  const [fileHint, setFileHint] = useState('最大 16MB，支持 pdf/doc/xls/txt 等');
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const response = await documentAPI.getDocuments();
      setDocuments(response.data);
    } catch (error) {
      setError('加载文档列表失败');
      console.error('Failed to load documents:', error);
    }
  };

  const handleCreateDocument = (type: 'file' | 'url') => {
    setEditingDoc(null);
    setDialogType(type);
    setFormData({
      name: '',
      url: '',
      priority: 1,
      file: null
    });
    setDialogOpen(true);
  };

  const handleEditDocument = (doc: Document) => {
    setEditingDoc(doc);
    setDialogType(doc.type);
    setFormData({
      name: doc.name,
      url: doc.url || '',
      priority: doc.priority,
      file: null
    });
    setDialogOpen(true);
  };

  const handleDeleteDocument = async (docId: number) => {
    if (window.confirm('确定要删除这个文档吗？')) {
      try {
        await documentAPI.deleteDocument(docId);
        setDocuments(prev => prev.filter(doc => doc.id !== docId));
      } catch (error) {
        setError('删除文档失败');
        console.error('Failed to delete document:', error);
      }
    }
  };

  const handleDownload = async (doc: Document) => {
    if (doc.type === 'url') {
      window.open(doc.url, '_blank');
    } else {
      // 在真实应用中，这里会从后端下载文件
      alert('文件下载功能需要后端支持: ' + doc.name);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    try {
      if (dialogType === 'url') {
        // URL 类型使用 JSON 数据
        const response = await documentAPI.createDocument({
          name: formData.name,
          url: formData.url,
          priority: formData.priority,
          type: 'url'
        });
        setDocuments(prev => [...prev, response.data]);
      } else {
        // 文件类型使用 FormData
        if (!formData.file) {
          setError('请选择要上传的文件');
          return;
        }
        
        const formDataToSend = new FormData();
        formDataToSend.append('name', formData.name || formData.file.name);
        formDataToSend.append('priority', formData.priority.toString());
        formDataToSend.append('file', formData.file);
        
        const response = await axios.post('/api/admin/documents', formDataToSend, {
          onUploadProgress: (evt) => {
            if (evt.total) {
              const p = Math.round((evt.loaded / evt.total) * 100);
              setProgress(p);
            }
          }
        });
        setDocuments(prev => [...prev, response.data]);
      }
      
      setDialogOpen(false);
      setFormData({ name: '', url: '', priority: 1, file: null });
      setProgress(null);
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (status === 413) {
          setError('文件超过 16MB 限制');
        } else {
          setError(error.response?.data?.error || '保存文档失败');
        }
      } else {
        setError('保存文档失败');
      }
      console.error('Failed to save document:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        setError(`文件过大 (${(file.size/1024/1024).toFixed(2)}MB)，最大允许 ${MAX_SIZE_MB}MB`);
        return;
      }
      setFormData(prev => ({
        ...prev,
        file,
        name: prev.name || file.name
      }));
      setError('');
      setFileHint(`已选择: ${file.name} (${(file.size/1024/1024).toFixed(2)}MB)`);
    }
  };

  const handleChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '-';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5">产品文档管理</Typography>
        <Box>
          <Button
            variant="contained"
            startIcon={<Upload />}
            onClick={() => handleCreateDocument('file')}
            sx={{ mr: 1 }}
          >
            上传文档
          </Button>
          <Button
            variant="outlined"
            startIcon={<Link />}
            onClick={() => handleCreateDocument('url')}
          >
            添加URL
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
          {progress !== null && (
            <Typography variant="body2" sx={{ mb: 1 }}>上传进度: {progress}%</Typography>
          )}

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>名称</TableCell>
              <TableCell>类型</TableCell>
              <TableCell>优先级</TableCell>
              <TableCell>文件大小</TableCell>
              <TableCell>创建时间</TableCell>
              <TableCell>操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {documents.map((doc) => (
              <TableRow key={doc.id}>
                <TableCell>{doc.name}</TableCell>
                <TableCell>
                  <Chip
                    label={doc.type === 'file' ? '文件' : 'URL'}
                    color={doc.type === 'file' ? 'primary' : 'secondary'}
                    size="small"
                  />
                </TableCell>
                <TableCell>{doc.priority}</TableCell>
                <TableCell>{formatFileSize(doc.size)}</TableCell>
                <TableCell>{new Date(doc.createdAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  <IconButton
                    size="small"
                    onClick={() => handleDownload(doc)}
                    title={doc.type === 'file' ? '下载' : '打开链接'}
                  >
                    <Download />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => handleEditDocument(doc)}
                  >
                    <Edit />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => handleDeleteDocument(doc.id)}
                  >
                    <Delete />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingDoc ? '编辑文档' : (dialogType === 'file' ? '上传文档' : '添加URL')}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="名称"
            fullWidth
            variant="outlined"
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            sx={{ mb: 2 }}
          />
          
          {dialogType === 'url' ? (
            <TextField
              margin="dense"
              label="URL地址"
              fullWidth
              variant="outlined"
              value={formData.url}
              onChange={(e) => handleChange('url', e.target.value)}
              sx={{ mb: 2 }}
            />
          ) : (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" gutterBottom>
                选择文件（{fileHint}）
              </Typography>
              <Input
                type="file"
                onChange={handleFileChange}
                inputProps={{
                  accept: '.pdf,.doc,.docx,.xls,.xlsx,.txt'
                }}
              />
            </Box>
          )}

          <TextField
            margin="dense"
            label="优先级"
            type="number"
            fullWidth
            variant="outlined"
            value={formData.priority}
            onChange={(e) => handleChange('priority', parseInt(e.target.value))}
            inputProps={{ min: 1, max: 10 }}
            helperText="数字越大优先级越高（1-10）"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>取消</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? '保存中...' : '保存'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DocumentManagement;
