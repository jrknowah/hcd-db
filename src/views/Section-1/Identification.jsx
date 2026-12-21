import React, { useState, useEffect } from 'react';
import {
  Box, Tabs, Tab, Typography, Button, Grid, Card, InputLabel, OutlinedInput, 
  Modal, IconButton, Chip, LinearProgress, Alert, CardContent, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions, List, ListItem, ListItemText,
  ListItemSecondaryAction, Tooltip, CircularProgress
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  PictureAsPdf as PdfIcon,
  Visibility as ViewIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import { azureBlobService } from '../../backend/services/azureBlobService';
import { ARCHIVE_SECTIONS, SECTION_CATEGORIES, sectionDocType, filterSectionFiles } from '../../utils/archiveSections';
import { useClientPersistence } from '../../hooks/useClientPersistence';
import logUserAction from '../../backend/config/logAction';
import ClientFace from './ClientFace';
import HmisDataElements from './HmisDataElements';
import Referrals from './Referrals';
import ExitForm from './ExitForm';
import ClientExportPDF from '../../components/ClientExportPDF';
import ClientInfoBanner from '../../components/shared/ClientInfoBanner';
import { useTabFromLink } from '../../hooks/useTabFromLink';

const DOC_TYPES = SECTION_CATEGORIES[ARCHIVE_SECTIONS.IDENTIFICATION];

const MOCK_FILES = [
  { 
    fileName: 'mock_id_card.pdf', 
    blobUrl: '/mock/path/id_card.pdf',
    docType: 'Identification Card',
    uploadDate: '2024-03-15T10:30:00Z',
    fileSize: 1024000
  },
  { 
    fileName: 'mock_drivers_license.jpg', 
    blobUrl: '/mock/path/drivers_license.jpg',
    docType: "Driver's License",
    uploadDate: '2024-03-14T15:45:00Z',
    fileSize: 2048000
  },
];

const Identification = () => {
  const API_URL = import.meta.env.VITE_APP_API_URL;
  
  const { clientID, client, hasClient, user, shouldUseMockData, isDevelopment } = useClientPersistence();
  
  // State management
  const [forceMockData, setForceMockData] = useState(false);
  const tabFromLink = useTabFromLink();
  const [tabIndex, setTabIndex] = useState(tabFromLink ?? 0);
  const [files, setFiles] = useState([]);
  const [filesToUpload, setFilesToUpload] = useState({});
  const [uploadProgress, setUploadProgress] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  
  // File management states
  const [fileToDelete, setFileToDelete] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [filePreview, setFilePreview] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const effectiveMockData = forceMockData || shouldUseMockData;

  // ✅ Reset local state when client changes (prevents stale data from previous client)
  useEffect(() => {
    setFiles([]);
    setFilesToUpload({});
    setUploadProgress({});
    setError(null);
    setSuccessMessage('');
    setFileToDelete(null);
    setDeleteConfirmOpen(false);
    setFilePreview(null);
    setPreviewOpen(false);
  }, [client?.clientID]);

  // Load files when client changes
  useEffect(() => {
    if (!client?.clientID) return;

    setLoading(true);
    setError(null);
    
    if (effectiveMockData) {
      const timer = setTimeout(() => {
        setFiles(MOCK_FILES);
        setLoading(false);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      azureBlobService.listClientFiles(client.clientID)
        .then((filesData) => {
          console.log('📂 Azure files loaded:', filesData);
          setFiles(filterSectionFiles(filesData, ARCHIVE_SECTIONS.IDENTIFICATION, DOC_TYPES));
          setLoading(false);
        })
        .catch((err) => {
          console.error("❌ Error fetching files from Azure:", err);
          
          const errorMsg = err.response?.data?.message 
            || err.message 
            || "Failed to load client files from Azure storage";
          
          setError(`Error loading files: ${errorMsg}. Please try again or contact support.`);
          setFiles([]);
          setLoading(false);
          
          if (isDevelopment) {
            console.warn("⚠️ Falling back to mock data due to API error");
            setFiles(MOCK_FILES);
            setForceMockData(true);
          }
        });
    }
  }, [client?.clientID, effectiveMockData, isDevelopment]);

  // Clear success message after 5 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  if (!hasClient || !client) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '400px', p: 4 }}>
        <CircularProgress sx={{ mb: 2 }} />
        <Typography variant="h6" color="text.secondary">
          Loading client data...
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Please wait while we retrieve the client information
        </Typography>
      </Box>
    );
  }

  const handleTabChange = (event, newValue) => setTabIndex(newValue);

  const handleFileSelect = (docType, file) => {
    if (!file) return;
    
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      setError(`File "${file.name}" is too large. Maximum size is 10MB.`);
      return;
    }
    
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    
    if (!allowedTypes.includes(file.type)) {
      setError(`File type "${file.type}" is not supported. Please upload PDF, Word, or image files.`);
      return;
    }

    setError(null);
    setFilesToUpload((prev) => ({ ...prev, [docType]: file }));
  };

  const handleFileUpload = async (docType) => {
    const fileToUpload = filesToUpload[docType];
    if (!fileToUpload || !client) {
      setError("Please select a file and ensure a client is selected.");
      return;
    }

    setUploadProgress((prev) => ({ ...prev, [docType]: 0 }));
    setError(null);

    try {
      if (effectiveMockData) {
        for (let i = 0; i <= 100; i += 10) {
          setUploadProgress((prev) => ({ ...prev, [docType]: i }));
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        
        const mockFile = {
          fileName: fileToUpload.name,
          blobUrl: `/mock/uploads/${fileToUpload.name}`,
          docType: docType,
          uploadDate: new Date().toISOString(),
          fileSize: fileToUpload.size
        };
        
        setFiles((prev) => [mockFile, ...prev]);
        setSuccessMessage(`✅ ${fileToUpload.name} uploaded successfully (Mock)`);
      } else {
        setUploadProgress((prev) => ({ ...prev, [docType]: 20 }));
        
        const uploadResult = await azureBlobService.uploadFile(
          fileToUpload, 
          client.clientID, 
          sectionDocType(ARCHIVE_SECTIONS.IDENTIFICATION, docType)
        );
        
        setUploadProgress((prev) => ({ ...prev, [docType]: 100 }));
        
        const newFile = {
          fileName: uploadResult.fileName,
          blobUrl: uploadResult.blobUrl,
          blobName: uploadResult.blobName,
          docType: docType,
          uploadDate: uploadResult.uploadDate,
          fileSize: uploadResult.fileSize
        };
        
        setFiles((prev) => [newFile, ...prev]);
        setSuccessMessage(`✅ ${uploadResult.fileName} uploaded successfully to Azure`);

        if (user && user.id !== 'mock-user-123') {
          await logUserAction(user, "UPLOAD_DOCUMENT", {
            clientID: client.clientID,
            docType,
            fileName: uploadResult.fileName,
            blobName: uploadResult.blobName
          });
        }
      }
      
      setFilesToUpload((prev) => {
        const updated = { ...prev };
        delete updated[docType];
        return updated;
      });
      
      setTimeout(() => {
        setUploadProgress((prev) => {
          const updated = { ...prev };
          delete updated[docType];
          return updated;
        });
      }, 2000);
      
    } catch (err) {
      console.error("❌ Error uploading file:", err);
      
      const errorMsg = err.response?.data?.message 
        || err.message 
        || "Failed to upload file";
      
      setError(`Upload failed: ${errorMsg}`);
      
      setUploadProgress((prev) => {
        const updated = { ...prev };
        delete updated[docType];
        return updated;
      });
    }
  };

  const handleDownloadFile = async (file) => {
    try {
      if (effectiveMockData) {
        alert(`Mock download: ${file.fileName}`);
        return;
      }

      const downloadUrl = await azureBlobService.generateDownloadUrl(file.blobName || file.fileName);
      
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = file.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      if (user && user.id !== 'mock-user-123') {
        await logUserAction(user, "DOWNLOAD_DOCUMENT", {
          clientID: client.clientID,
          fileName: file.fileName,
          blobName: file.blobName
        });
      }
    } catch (err) {
      console.error("❌ Error downloading file:", err);
      setError(`Failed to download ${file.fileName}: ${err.message}`);
    }
  };

  const handleDeleteFile = async () => {
    if (!fileToDelete) return;

    try {
      if (effectiveMockData) {
        setFiles((prev) => prev.filter(f => f.fileName !== fileToDelete.fileName));
        setSuccessMessage(`✅ ${fileToDelete.fileName} deleted successfully (Mock)`);
      } else {
        await azureBlobService.deleteFile(fileToDelete.blobName || fileToDelete.fileName, client.clientID);
        setFiles((prev) => prev.filter(f => f.fileName !== fileToDelete.fileName));
        setSuccessMessage(`✅ ${fileToDelete.fileName} deleted successfully`);
        
        if (user && user.id !== 'mock-user-123') {
          await logUserAction(user, "DELETE_DOCUMENT", {
            clientID: client.clientID,
            fileName: fileToDelete.fileName,
            blobName: fileToDelete.blobName
          });
        }
      }
    } catch (err) {
      console.error("❌ Error deleting file:", err);
      setError(`Failed to delete ${fileToDelete.fileName}: ${err.message}`);
    } finally {
      setDeleteConfirmOpen(false);
      setFileToDelete(null);
    }
  };

  const handlePreviewFile = async (file) => {
    const name = file.fileName.toLowerCase();
    const isPdf = name.endsWith('.pdf');
    const isImage = /\.(jpe?g|png|gif)$/.test(name);

    // Mock mode or unsupported types: keep the existing dialog (download fallback)
    if (effectiveMockData || (!isPdf && !isImage)) {
      setFilePreview(file);
      setPreviewOpen(true);
      return;
    }

    // Open the tab immediately, inside the click, or the popup blocker kills it
    const tab = window.open('', '_blank');

    try {
      const url = await azureBlobService.generateDownloadUrl(
        file.blobName || file.fileName,
        1,
        { inline: true }
      );
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.assign(url); // popup blocked: open in same tab
      }

      if (user && user.id !== 'mock-user-123') {
        logUserAction(user, 'VIEW_DOCUMENT', {
          clientID: client.clientID,
          fileName: file.fileName,
          blobName: file.blobName
        }).catch(() => {});
      }
    } catch (err) {
      tab?.close();
      console.error('❌ Preview failed:', err);
      setError(`Failed to open ${file.fileName}: ${err.message}`);
    }
  };
  const getFileIcon = (file) => {
    const fileName = file.fileName.toLowerCase();
    if (fileName.endsWith('.pdf')) return <PdfIcon color="error" />;
    if (fileName.match(/\.(jpg|jpeg|png|gif)$/)) return <ViewIcon color="primary" />;
    return <UploadIcon />;
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <Card sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Client Identification & Documents
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Viewing documents for: <strong>{client?.clientFirstName || 'Unknown'} {client?.clientLastName || 'Client'}</strong>
        {clientID && ` (ID: ${clientID})`}
      </Typography>

      {/* Success/Error Messages */}
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {successMessage && (
        <Alert severity="success" onClose={() => setSuccessMessage('')} sx={{ mb: 2 }}>
          {successMessage}
        </Alert>
      )}

      {/* Mock Data Toggle for Development */}
      {isDevelopment && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Development Mode: 
          <Button 
            size="small" 
            onClick={() => setForceMockData(!forceMockData)}
            sx={{ ml: 2 }}
          >
            {effectiveMockData ? "Switch to Real Data" : "Switch to Mock Data"}
          </Button>
        </Alert>
      )}

      <Tabs value={tabIndex} onChange={handleTabChange} sx={{ mb: 3 }}>
        <Tab label="Client Face Sheet" />
        <Tab label="Documents & Uploads" />
        <Tab label="Referrals" />
        <Tab label="Exit Form" />
        <Tab label="Export Complete Chart" />
      </Tabs>

      <ClientInfoBanner sx={{ mb: 2 }} exportSection={1} />

      {/* Tab 0: Client Face Sheet */}
      {tabIndex === 0 && <Box p={3}><ClientFace /><HmisDataElements client={client} /></Box>}
      
      {/* Tab 1: Documents & Uploads */}
      {tabIndex === 1 && (
        <Box p={3}>
          <Typography variant="h5" gutterBottom>
            Upload Client Documents
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Upload supporting documents for the client. Accepted formats: PDF, Word, Images (JPEG, PNG, GIF). Max file size: 10MB.
          </Typography>

          {/* Upload Cards */}
          <Grid container spacing={3} sx={{ mb: 4 }}>
            {DOC_TYPES.map((docTitle) => (
              <Grid item xs={12} sm={6} md={4} key={docTitle}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle1" gutterBottom>
                      {docTitle}
                    </Typography>
                    <InputLabel htmlFor={`file-${docTitle}`}>
                      Choose File
                    </InputLabel>
                    <OutlinedInput
                      id={`file-${docTitle}`}
                      type="file"
                      fullWidth
                      onChange={(e) => handleFileSelect(docTitle, e.target.files[0])}
                      sx={{ mt: 1 }}
                    />
                    {filesToUpload[docTitle] && (
                      <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                        Selected: {filesToUpload[docTitle].name}
                      </Typography>
                    )}
                    {uploadProgress[docTitle] !== undefined && (
                      <Box sx={{ mt: 2 }}>
                        <LinearProgress variant="determinate" value={uploadProgress[docTitle]} />
                        <Typography variant="caption" display="block" align="center" sx={{ mt: 1 }}>
                          Uploading... {uploadProgress[docTitle]}%
                        </Typography>
                      </Box>
                    )}
                  </CardContent>
                  
                  <CardActions>
                    <Button
                      variant="contained"
                      fullWidth
                      startIcon={<UploadIcon />}
                      onClick={() => handleFileUpload(docTitle)}
                      disabled={!filesToUpload[docTitle] || uploadProgress[docTitle] !== undefined}
                    >
                      {uploadProgress[docTitle] !== undefined ? "Uploading..." : "Upload"}
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>

          {/* Files List Section */}
          <Box>
            <Typography variant="h6" gutterBottom>
              Uploaded Documents ({files.length})
            </Typography>
            
            {loading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <LinearProgress sx={{ flexGrow: 1 }} />
                <Typography variant="body2">Loading files...</Typography>
              </Box>
            ) : files.length === 0 ? (
              <Alert severity="info">
                No documents uploaded yet. Use the upload forms above to add client documents.
              </Alert>
            ) : (
              <Grid container spacing={2}>
                {files.map((file, index) => (
                  <Grid item xs={12} sm={6} md={4} key={index}>
                    <Card variant="outlined">
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                          <Typography variant="h6" component="span">
                            {getFileIcon(file)}
                          </Typography>
                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography variant="subtitle2" noWrap title={file.fileName}>
                              {file.fileName}
                            </Typography>
                            <Chip 
                              label={file.docType} 
                              size="small" 
                              variant="outlined" 
                              sx={{ mb: 1 }}
                            />
                            <Typography variant="caption" display="block" color="text.secondary">
                              Size: {formatFileSize(file.fileSize)}
                            </Typography>
                            <Typography variant="caption" display="block" color="text.secondary">
                              Uploaded: {new Date(file.uploadDate).toLocaleDateString()}
                            </Typography>
                          </Box>
                        </Box>
                      </CardContent>
                      
                      <CardActions>
                        <Tooltip title="Preview">
                          <IconButton 
                            size="small" 
                            onClick={() => handlePreviewFile(file)}
                          >
                            <ViewIcon />
                          </IconButton>
                        </Tooltip>
                        
                        <Tooltip title="Download">
                          <IconButton 
                            size="small" 
                            onClick={() => handleDownloadFile(file)}
                          >
                            <DownloadIcon />
                          </IconButton>
                        </Tooltip>
                        
                        <Tooltip title="Delete">
                          <IconButton 
                            size="small" 
                            color="error"
                            onClick={() => {
                              setFileToDelete(file);
                              setDeleteConfirmOpen(true);
                            }}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>
        </Box>
      )}
      
      {/* Tab 2: Referrals */}
      {tabIndex === 2 && <Box p={3}><Referrals /></Box>}
      
      {/* Tab 3: Exit Form */}
      {tabIndex === 3 && <Box p={3}><ExitForm /></Box>}

      {/* Tab 4: Export Complete Chart */}
      {tabIndex === 4 && (
        <Box p={3}>
          <ClientExportPDF clientID={clientID} />
        </Box>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{fileToDelete?.fileName}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
          <Button onClick={handleDeleteFile} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* File Preview Dialog */}
      <Dialog 
        open={previewOpen} 
        onClose={() => setPreviewOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">
              {filePreview?.fileName}
            </Typography>
            <IconButton onClick={() => setPreviewOpen(false)}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {filePreview && (
            <Box sx={{ textAlign: 'center' }}>
              {filePreview.fileName.toLowerCase().match(/\.(jpg|jpeg|png|gif)$/) ? (
                <img 
                  src={filePreview.blobUrl} 
                  alt={filePreview.fileName}
                  style={{ maxWidth: '100%', maxHeight: '500px' }}
                />
              ) : (
                <Box sx={{ p: 4 }}>
                  <Typography variant="h6" gutterBottom>
                    Preview not available for this file type
                  </Typography>
                  <Button 
                    variant="contained" 
                    startIcon={<DownloadIcon />}
                    onClick={() => handleDownloadFile(filePreview)}
                  >
                    Download to View
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default Identification;