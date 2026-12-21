import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Box, Alert, LinearProgress, TextField, IconButton, Tooltip } from '@mui/material';
import {
  FolderShared as FolderIcon,
  Delete as DeleteIcon,
  Lock as LockIcon,
  LockOpen as LockOpenIcon,
} from '@mui/icons-material';
import { selectUserRoles } from '../../backend/store/slices/authSlice';
import {
  canUnlockRecords, isRecordSubmitted, fetchMiscDocumentRecords, registerMiscDocument,
  submitMiscDocument, unlockMiscDocument, deleteMiscDocument,
} from '../../utils/recordLifecycle';
import { LifecycleStatusChip, ReasonDialog } from '../../components/shared/RecordLifecycle';
import { useClientPersistence } from '../../hooks/useClientPersistence';
import { azureBlobService } from '../../backend/services/azureBlobService';
import { ARCHIVE_SECTIONS, SECTION_CATEGORIES, sectionDocType, filterSectionFiles } from '../../utils/archiveSections';
import SectionArchiveLayout from '../../components/shared/SectionArchiveLayout';

/**
 * MiscDoc (Section 6)
 *
 * Uses the same layout as Section 3's Mental Health Archive
 * (components/shared/SectionArchiveLayout): one upload card per category,
 * an upload dialog, and the archived documents table. Data stays local:
 * - useClientPersistence hook for clientID
 * - Direct azureBlobService calls (no Redux)
 *
 * Each file has a record in dbo.MiscDocuments (routes/MiscDoc.js): uploads
 * are registered right after they are stored. A document is a draft until it
 * is submitted; a submitted document can't be removed except by IT Admin /
 * Level 1. Deleting needs a reason and is soft: the record is kept, marked
 * deleted, and the file stays in storage. Files uploaded before records were
 * kept get a draft record the first time someone submits or deletes them.
 */

// Document categories for miscellaneous documents
const DOCUMENT_CATEGORIES = SECTION_CATEGORIES[ARCHIVE_SECTIONS.MISC_DOCS];

// Allowed file types
const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

// Max file size (10MB)
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const MiscDoc = () => {
  // ✅ Get clientID from useClientPersistence hook (Section 1 pattern)
  const { clientID: hookClientID, loading: clientLoading } = useClientPersistence();

  // ✅ Extract string value from hook result
  const clientID = React.useMemo(() => {
    if (!hookClientID) return null;
    if (typeof hookClientID === 'string') return hookClientID;
    if (typeof hookClientID === 'object' && hookClientID.clientID) {
      return String(hookClientID.clientID);
    }
    try {
      return String(hookClientID);
    } catch (error) {
      console.error('❌ Failed to extract clientID:', error);
      return null;
    }
  }, [hookClientID]);

  // Component state
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [description, setDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const canUnlock = canUnlockRecords(useSelector(selectUserRoles));
  // { file, action: 'delete' | 'unlock' } for the reason dialog
  const [reasonTarget, setReasonTarget] = useState(null);

  // Fetch files when clientID changes, dropping the previous client's state
  useEffect(() => {
    setFiles([]);
    setError(null);
    setSuccess(null);
    setDescription('');

    if (clientID) {
      fetchFiles();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientID]);

  const fetchFiles = async () => {
    if (!clientID) return;

    setLoading(true);
    setError(null);

    try {
      const [result, records] = await Promise.all([
        azureBlobService.listClientFiles(clientID, 'misc_documents'),
        fetchMiscDocumentRecords(clientID),
      ]);
      const byBlob = new Map((records || []).map(r => [r.blobName, r]));
      setFiles(
        filterSectionFiles(result, ARCHIVE_SECTIONS.MISC_DOCS, DOCUMENT_CATEGORIES)
          .map(f => ({ ...f, record: byBlob.get(f.blobName) || null }))
          // Deleted documents stay in storage but leave the client's list
          .filter(f => !f.record || f.record.active !== false)
      );
    } catch (error) {
      console.error('❌ Error fetching files:', error);
      setError(error.message || 'Failed to fetch files');
      setFiles([]);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (category, file) => {
    if (!clientID) {
      setError('No client selected. Please select a client first.');
      return;
    }

    setIsUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const stored = await azureBlobService.uploadFile(
        file,
        clientID,
        sectionDocType(ARCHIVE_SECTIONS.MISC_DOCS, category)
      );
      // Record it (as a draft) so it can be submitted, locked and deleted with a reason
      await registerMiscDocument(clientID, {
        blobName: stored.blobName,
        fileName: file.name,
        category,
        description,
        fileSize: file.size,
        mimeType: file.type,
      });
      setSuccess(`File "${file.name}" uploaded as a draft. Submit it to lock it.`);
      await fetchFiles();
    } catch (error) {
      console.error('❌ Upload failed:', error);
      setError(error.message || 'Failed to upload file');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async (file) => {
    try {
      const downloadUrl = await azureBlobService.generateDownloadUrl(file.blobName);
      window.open(downloadUrl, '_blank');
      setSuccess(`File "${file.fileName}" download started!`);
    } catch (error) {
      console.error('❌ Download failed:', error);
      setError(error.message || 'Failed to download file');
    }
  };

  // The file's record; files from before records were kept get one now
  const ensureRecord = async (file) => {
    if (file.record) return file.record;
    return registerMiscDocument(clientID, {
      blobName: file.blobName,
      fileName: file.fileName,
      category: file.docType,
      fileSize: file.fileSize,
      mimeType: file.contentType,
      legacy: true,
    });
  };

  const handleSubmitDocument = async (file) => {
    if (!window.confirm(`Submit "${file.fileName}"? Once submitted it is locked and only an IT Admin or Level 1 user can unlock or delete it.`)) return;
    setError(null);
    try {
      const record = await ensureRecord(file);
      await submitMiscDocument(record.documentID);
      setSuccess(`"${file.fileName}" submitted and locked.`);
      await fetchFiles();
    } catch (err) {
      setError(err.message || 'Failed to submit document');
    }
  };

  // Delete (soft) or unlock, with the reason from the dialog
  const handleReasonConfirm = async (reason) => {
    const { file, action } = reasonTarget;
    const record = await ensureRecord(file);
    if (action === 'unlock') {
      await unlockMiscDocument(record.documentID, reason);
      setSuccess(`"${file.fileName}" unlocked.`);
    } else {
      await deleteMiscDocument(record.documentID, reason);
      setSuccess(`"${file.fileName}" deleted.`);
    }
    await fetchFiles();
  };

  const recordColumns = [
    {
      header: 'Status',
      render: (file) => <LifecycleStatusChip record={file.record || { locked: false }} />,
    },
    {
      header: 'Record',
      render: (file) => {
        const submitted = !!file.record && isRecordSubmitted(file.record);
        return (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {!submitted && (
              <Tooltip title="Submit (lock)">
                <IconButton size="small" color="primary" onClick={() => handleSubmitDocument(file)} aria-label="Submit document">
                  <LockIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {submitted && canUnlock && (
              <Tooltip title="Unlock (IT Admin / Level 1)">
                <IconButton size="small" color="warning" onClick={() => setReasonTarget({ file, action: 'unlock' })} aria-label="Unlock document">
                  <LockOpenIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {(!submitted || canUnlock) && (
              <Tooltip title={submitted ? 'Delete submitted document (IT Admin / Level 1)' : 'Delete'}>
                <IconButton size="small" color="error" onClick={() => setReasonTarget({ file, action: 'delete' })} aria-label="Delete document">
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        );
      },
    },
  ];

  // Show loading state while client is being loaded
  if (clientLoading) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info">Loading client information...</Alert>
        <LinearProgress sx={{ mt: 2 }} />
      </Box>
    );
  }

  // Show message if no client is selected
  if (!clientID) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning">
          Please select a client from Section 1 (Identification) first.
        </Alert>
      </Box>
    );
  }

  return (
    <>
    <SectionArchiveLayout
      icon={<FolderIcon color="primary" fontSize="large" />}
      title="Miscellaneous Documents"
      subtitle={`Upload and manage miscellaneous documents for client: ${clientID}`}
      files={files}
      loading={loading}
      uploading={isUploading}
      error={error}
      success={success}
      onClearError={() => setError(null)}
      onClearSuccess={() => setSuccess(null)}
      onError={setError}
      categories={DOCUMENT_CATEGORIES}
      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.txt,.xls,.xlsx"
      allowedTypes={ALLOWED_FILE_TYPES}
      maxSize={MAX_FILE_SIZE}
      onUpload={handleUpload}
      onDownload={handleDownload}
      onRefresh={fetchFiles}
      extraColumns={recordColumns}
      onDialogClose={() => setDescription('')}
      dialogFields={
        <TextField
          fullWidth
          multiline
          rows={3}
          label="Description (Optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Additional notes"
          disabled={isUploading}
          sx={{ mt: 2 }}
        />
      }
      emptyTitle="No miscellaneous documents found"
      emptyText="Upload documents using the forms above"
    />
    <ReasonDialog
      open={!!reasonTarget}
      action={reasonTarget?.action || 'delete'}
      label="document"
      onConfirm={handleReasonConfirm}
      onClose={() => setReasonTarget(null)}
    />
    </>
  );
};

export default MiscDoc;
