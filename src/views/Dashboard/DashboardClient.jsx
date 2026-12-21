// Fixed DashboardClient.js with array safety checks

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  Typography,
  Grid,
  Card,
  CardContent,
  TextField,
  InputAdornment,
  Chip,
  IconButton,
  Tabs,
  Tab,
  Breadcrumbs,
  Link,
  Alert,
  Fade,
  Zoom,
  Paper,
  Tooltip,
  CircularProgress,
  Stack,
  Badge,
  Snackbar
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  ViewList as ViewListIcon,
  ViewModule as ViewModuleIcon,
  Refresh as RefreshIcon,
  Person as PersonIcon,
  Group as GroupIcon,
  Assessment as AssessmentIcon,
  Assignment as AssignmentIcon,
  Close as CloseIcon,
  Home as HomeIcon,
  TrendingUp as TrendingUpIcon,
  Schedule as ScheduleIcon,
  Edit as EditIcon,
  ExitToApp as DischargedIcon
} from '@mui/icons-material';

import ClientProfileCard from 'src/components/cards/ClientProfileCard';
import ClientTable from 'src/components/tables/ClientTable';
import NewClient from './NewClient';
import ReadmitDialog from './ReadmitDialog';
import NavigationDebugger from '../../components/debug/NavigationDebugger';
import DueItemsWorklist from './DueItemsWorklist';
import { matchesClientSearch } from '../../utils/clientSearch';

// Import Redux actions
import { 
  fetchClients, 
  selectAllClients, 
  selectClientsLoading, 
  selectClientsError,
  fetchClientById,
  setSelectedClient
} from '../../backend/store/slices/clientSlice';

const DashboardClient = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  
  // Redux selectors with array safety
  const user = useSelector((state) => state.auth?.user);
  const clientsFromStore = useSelector(selectAllClients);
  const clients = Array.isArray(clientsFromStore) ? clientsFromStore : [];
  const selectedClient = useSelector((state) => state.clients?.selectedClient);
  const loading = useSelector(selectClientsLoading);
  const error = useSelector(selectClientsError);
  
  // Local state
  const [newClientModal, setNewClientModal] = useState(false);
  const [editClientModal, setEditClientModal] = useState(false);
  const [editingClientID, setEditingClientID] = useState(null);
  const [editingClientData, setEditingClientData] = useState(null);
  const [selectedClientID, setSelectedClientID] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBy, setFilterBy] = useState('all');
  const [viewMode, setViewMode] = useState('table');
  const [activeTab, setActiveTab] = useState(0);
  const [showDebugModal, setShowDebugModal] = useState(false);
  const [readmitClient, setReadmitClient] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  // Debug logging
  console.log('Current pathname:', location.pathname);
  console.log('URL Client ID from params:', searchParams.get('clientID'));

  // API test effect
  // useEffect(() => {
  //   console.log('API URL:', import.meta.env.VITE_API_URL);
  //   console.log('Redux clients state:', clients);
  //   console.log('Redux loading state:', loading);
  //   console.log('Redux error state:', error);
    
  //   // Test API call directly
  //   console.log('Testing API call...');
  //   fetch(`${import.meta.env.VITE_API_URL}/api/clients`)
  //     .then(response => {
  //       console.log('API Response status:', response.status);
  //       return response.json();
  //     })
  //     .then(data => {
  //       console.log('Real clients from API:', data);
  //       console.log('Number of clients:', data?.length);
  //     })
  //     .catch(err => {
  //       console.error('API call failed:', err);
  //     });
  // }, [clients, loading, error]);

  // Load client from URL on page load/refresh (only for dashboard)
  useEffect(() => {
    const isDashboard = location.pathname === '/dashboard' || location.pathname === '/';
    
    if (isDashboard) {
      const clientIDFromParams = searchParams.get('clientID');
      if (clientIDFromParams) {
        console.log('Loading client from URL for dashboard:', clientIDFromParams);
        const existingClient = clients.find(c => c.clientID === clientIDFromParams);
        if (existingClient) {
          dispatch(setSelectedClient(existingClient));
        } else {
          dispatch(fetchClientById(clientIDFromParams));
        }
      }
    }
  }, [location.pathname, searchParams, dispatch, clients]);

  // Restore client on page refresh
  useEffect(() => {
    const clientIDFromURL = searchParams.get('clientID');
    
    if (clientIDFromURL && !selectedClient && !loading) {
      console.log('Attempting to restore client:', clientIDFromURL);
      
      // Client records are never cached in web storage (PHI); always fetch.
      dispatch(fetchClientById(clientIDFromURL));
      setSelectedClientID(clientIDFromURL);
    }
  }, [searchParams, selectedClient, loading, dispatch]);

  // Fetch clients on component mount
  useEffect(() => {
    if (dispatch) {
      dispatch(fetchClients());
    }
  }, [dispatch]);

  // Tabs: 0 = current clients, 1 = discharged, 2 = recent activity.
  // Status comes from the API (discharged once the Exit Form's exit date arrives).
  const { currentClients, dischargedClients } = useMemo(() => ({
    currentClients: clients.filter(client => client.status !== 'discharged'),
    dischargedClients: clients.filter(client => client.status === 'discharged'),
  }), [clients]);
  const tabClients = activeTab === 1 ? dischargedClients : currentClients;

  // Filter and search logic with array safety
  const filteredClients = useMemo(() => {
    let filtered = [...tabClients];

    if (searchQuery.trim()) {
      filtered = filtered.filter(client => matchesClientSearch(client, searchQuery));
    }

    if (filterBy !== 'all') {
      switch (filterBy) {
        case 'new':
          filtered = filtered.filter(client => {
            if (!client.createdAt) return false;
            const createdDate = new Date(client.createdAt);
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            return createdDate > weekAgo;
          });
          break;
        case 'veteran':
          filtered = filtered.filter(client => 
            client.clientVetStatus === 'Protected Veteran' || 
            client.clientVetStatus === 'I am a veteran, but I am not a protected veteran'
          );
          break;
        default:
          break;
      }
    }

    return filtered;
  }, [tabClients, searchQuery, filterBy]);

  // Dashboard statistics with array safety
  const dashboardStats = useMemo(() => {
    // Ensure clients is an array
    const clientsArray = Array.isArray(clients) ? clients : [];
    const totalClients = clientsArray.length;
    
    const newThisWeek = clientsArray.filter(client => {
      if (!client.createdAt) return false;
      const createdDate = new Date(client.createdAt);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return createdDate > weekAgo;
    }).length;
    
    const veterans = clientsArray.filter(client => 
      client.clientVetStatus === 'Protected Veteran' || 
      client.clientVetStatus === 'I am a veteran, but I am not a protected veteran'
    ).length;

    return {
      total: totalClients,
      newThisWeek,
      veterans,
      active: currentClients.length,
      discharged: dischargedClients.length
    };
  }, [clients, currentClients, dischargedClients]);

  // Clean React Router navigation (no page reload)
  const handleGoToSection = useCallback((sectionName, clientID) => {
  console.log('Navigating to section:', sectionName, 'with client:', clientID);
  
  if (clientID) {
    // Find and set the client data in Redux store before navigation
    const client = clients.find(c => c.clientID === clientID);
    if (client) {
      dispatch(setSelectedClient(client));
      console.log('Client set in Redux:', client);
      
      // ✅ FIXED: Use path parameters instead of query parameters
      const routeName = sectionName.charAt(0).toUpperCase() + sectionName.slice(1);
      const targetPath = `/${routeName}/${clientID}`;  // ✅ Changed from ?clientID= to /${clientID}
      
      console.log('Using React Router navigate to:', targetPath);
      navigate(targetPath);
      
    } else {
      console.error('Client not found:', clientID);
    }
  }
}, [clients, dispatch, navigate]);

  // "My due items" row: open the client's chart at the tab that holds the item
  const handleOpenDueItem = useCallback((item, href) => {
    const client = clients.find(c => String(c.clientID) === String(item.clientID));
    if (client) dispatch(setSelectedClient(client));
    navigate(href);
  }, [clients, dispatch, navigate]);

  const handleBackToDashboard = useCallback(() => {
    console.log('Navigating back to Dashboard');
    navigate('/dashboard');
  }, [navigate]);

  // View Chart handler (navigates to Section1 - capitalized to match routes)
  const handleViewChart = useCallback((clientID) => {
    console.log('View chart for client:', clientID);
    handleGoToSection('section1', clientID);
  }, [handleGoToSection]);

  const handleViewForms = useCallback((clientID) => {
    console.log('View forms for client:', clientID);
    handleGoToSection('section2', clientID);
  }, [handleGoToSection]);

  // Event handlers
  const handleClientCreated = useCallback((clientID) => {
    console.log('Client created:', clientID);
    setNewClientModal(false);
    setSuccessMessage('Client created successfully!');
    setShowSuccess(true);
    
    // Refresh clients list
    dispatch(fetchClients());
  }, [dispatch]);

  const handleSelectClient = useCallback((clientID) => {
    console.log('Client selected:', clientID);
    setSelectedClientID(clientID);
    
    // Update URL to include clientID
    // setSearchParams({ clientID });

  }, []);

  // Edit handler - opens modal only
  const handleEditClient = useCallback((clientID) => {
    console.log('Edit client clicked:', clientID);
    
    const clientToEdit = clients.find(c => c.clientID === clientID);
    if (!clientToEdit) {
      console.error('Client not found');
      return;
    }
    
    setEditingClientID(clientID);
    setEditingClientData(clientToEdit);
    dispatch(setSelectedClient(clientToEdit));
    setEditClientModal(true);
  }, [clients, dispatch]);

  const handleSearchChange = useCallback((event) => {
    setSearchQuery(event.target.value);
  }, []);

  const handleFilterChange = useCallback((filter) => {
    setFilterBy(filter);
  }, []);

  const handleTabChange = useCallback((event, newValue) => {
    setActiveTab(newValue);
  }, []);

  const handleRefresh = useCallback(() => {
    dispatch(fetchClients());
  }, [dispatch]);

  const handleCloseModal = useCallback(() => {
    setNewClientModal(false);
  }, []);

  const handleOpenModal = useCallback(() => {
    setNewClientModal(true);
  }, []);

  const handleCloseEditModal = useCallback(() => {
    setEditClientModal(false);
    setEditingClientID(null);
    setEditingClientData(null);
  }, []);

  // Simple update handler - just show success message
  const handleClientUpdated = useCallback(() => {
    console.log('Client updated successfully');
    setEditClientModal(false);
    setEditingClientID(null);
    setEditingClientData(null);
    
    // Show success message
    setSuccessMessage('Client updated successfully!');
    setShowSuccess(true);
    
    // Refresh clients list
    dispatch(fetchClients());
  }, [dispatch]);

  // Readmission: the client returns to Current Clients with a new, blank stay
  const handleReadmitted = useCallback(({ client, stayNumber }) => {
    setReadmitClient(null);
    setSuccessMessage(`${client.clientFirstName || ''} ${client.clientLastName || ''} readmitted. Stay ${stayNumber} is under Previous Stays on their profile.`);
    setShowSuccess(true);
    setActiveTab(0);
    dispatch(fetchClients());
  }, [dispatch]);

  // Close success notification
  const handleCloseSuccess = useCallback(() => {
    setShowSuccess(false);
  }, []);

  // This component only renders the dashboard - sections are separate routes
  // Handle both root path and dashboard path
  const isDashboardRoute = location.pathname === '/dashboard' || location.pathname === '/';
  
  if (!isDashboardRoute) {
    console.log('Not on dashboard route, pathname:', location.pathname);
    return null;
  }

  // Render dashboard statistics
  const renderDashboardStats = () => (
    <Grid container spacing={3} sx={{ mb: 3 }}>
      {process.env.NODE_ENV === 'development' && (
        <Button
          variant="outlined"
          onClick={() => setShowDebugModal(true)}
          sx={{ ml: 2 }}
        >
          Debug
        </Button>
      )}
      <Grid item xs={12} sm={6} md={2.4}>
        <Card elevation={2} sx={{ 
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white'
        }}>
          <CardContent sx={{ textAlign: 'center', py: 3 }}>
            <GroupIcon sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
              {dashboardStats.total}
            </Typography>
            <Typography variant="body2">Total Clients</Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} sm={6} md={2.4}>
        <Card elevation={2} sx={{ 
          background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
          color: 'white'
        }}>
          <CardContent sx={{ textAlign: 'center', py: 3 }}>
            <TrendingUpIcon sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
              {dashboardStats.newThisWeek}
            </Typography>
            <Typography variant="body2">New This Week</Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} sm={6} md={2.4}>
        <Card elevation={2} sx={{ 
          background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
          color: 'white'
        }}>
          <CardContent sx={{ textAlign: 'center', py: 3 }}>
            <AssessmentIcon sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
              {dashboardStats.veterans}
            </Typography>
            <Typography variant="body2">Veterans</Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} sm={6} md={2.4}>
        <Card elevation={2} sx={{ 
          background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
          color: 'white'
        }}>
          <CardContent sx={{ textAlign: 'center', py: 3 }}>
            <ScheduleIcon sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
              {dashboardStats.active}
            </Typography>
            <Typography variant="body2">Active Cases</Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} sm={6} md={2.4}>
        <Card elevation={2} sx={{ 
          background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
          color: 'white'
        }}>
          <CardContent sx={{ textAlign: 'center', py: 3 }}>
            <DischargedIcon sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
              {dashboardStats.discharged}
            </Typography>
            <Typography variant="body2">Discharged</Typography>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  // Render filters and search
  const renderFiltersAndSearch = () => (
    <Paper elevation={1} sx={{ p: 2, mb: 3 }}>
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            placeholder="Search clients..."
            value={searchQuery}
            onChange={handleSearchChange}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
            variant="outlined"
            size="small"
          />
        </Grid>

        <Grid item xs={12} md={6}>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Chip
              label="All Clients"
              onClick={() => handleFilterChange('all')}
              color={filterBy === 'all' ? 'primary' : 'default'}
              variant={filterBy === 'all' ? 'filled' : 'outlined'}
            />
            <Chip
              label="New This Week"
              onClick={() => handleFilterChange('new')}
              color={filterBy === 'new' ? 'secondary' : 'default'}
              variant={filterBy === 'new' ? 'filled' : 'outlined'}
            />
            <Chip
              label="Veterans"
              onClick={() => handleFilterChange('veteran')}
              color={filterBy === 'veteran' ? 'info' : 'default'}
              variant={filterBy === 'veteran' ? 'filled' : 'outlined'}
            />
          </Stack>
        </Grid>

        <Grid item xs={12} md={2}>
          <Stack direction="row" spacing={1}>
            <Tooltip title="Refresh">
              <IconButton onClick={handleRefresh} disabled={loading}>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Table View">
              <IconButton 
                onClick={() => setViewMode('table')}
                color={viewMode === 'table' ? 'primary' : 'default'}
              >
                <ViewListIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Grid View">
              <IconButton 
                onClick={() => setViewMode('grid')}
                color={viewMode === 'grid' ? 'primary' : 'default'}
              >
                <ViewModuleIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        </Grid>
      </Grid>

      <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="body2" color="text.secondary">
          Showing {filteredClients.length} of {tabClients.length} {activeTab === 1 ? 'discharged' : 'current'} clients
          {searchQuery && ` for "${searchQuery}"`}
        </Typography>
        
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleOpenModal}
          sx={{ minWidth: 160 }}
        >
          Add New Client
        </Button>
      </Box>
    </Paper>
  );

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Breadcrumbs sx={{ mb: 2 }}>
          <Link underline="hover" color="inherit" href="/dashboard">
            <HomeIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            Dashboard
          </Link>
          <Typography color="text.primary">Client Management</Typography>
        </Breadcrumbs>

        <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 1 }}>
          Client Management Dashboard
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Select a client to begin working with their information
        </Typography>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Dashboard Statistics */}
      {renderDashboardStats()}

      {/* Filters and Search */}
      {renderFiltersAndSearch()}

      {/* Loading State */}
      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
          <Typography sx={{ ml: 2 }}>Loading clients...</Typography>
        </Box>
      )}

      {/* Main Content */}
      {!loading && (
        <Fade in={!loading}>
          <Grid container spacing={3}>
            {/* Client List */}
            <Grid item xs={12} lg={selectedClientID ? 8 : 12}>
              <Paper elevation={2} sx={{ p: 2 }}>
                <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
                  <Tabs value={activeTab} onChange={handleTabChange}>
                    <Tab 
                      label={
                        <Badge badgeContent={currentClients.length} color="primary" max={999}>
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <GroupIcon sx={{ mr: 1 }} />
                            Current Clients
                          </Box>
                        </Badge>
                      } 
                    />
                    <Tab 
                      label={
                        <Badge badgeContent={dischargedClients.length} color="default" max={999}>
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <DischargedIcon sx={{ mr: 1 }} />
                            Discharged
                          </Box>
                        </Badge>
                      } 
                    />
                    <Tab 
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <AssignmentIcon sx={{ mr: 1 }} />
                          My Due Items
                        </Box>
                      } 
                    />
                  </Tabs>
                </Box>

                {/* Tab Content */}
                {(activeTab === 0 || activeTab === 1) && (
                  <ClientTable 
                    clients={filteredClients}
                    onSelectClient={handleSelectClient}
                    selectedClientID={selectedClientID}
                    viewMode={viewMode}
                    loading={loading}
                    onEditClient={handleEditClient}
                    onViewForms={handleViewForms}
                    onViewChart={handleViewChart}
                    onReadmit={setReadmitClient}
                  />
                )}

                {activeTab === 2 && (
                  <DueItemsWorklist onOpenItem={handleOpenDueItem} />
                )}
              </Paper>
            </Grid>

            {/* Client Profile Sidebar */}
            {selectedClientID && (
              <Grid item xs={12} lg={4}>
                <Zoom in={Boolean(selectedClientID)}>
                  <Box>
                    <ClientProfileCard 
                      clientID={selectedClientID}
                      onClose={() => setSelectedClientID(null)}
                      onEditClient={handleEditClient}
                      onViewForms={handleViewForms}
                    />
                  </Box>
                </Zoom>
              </Grid>
            )}
          </Grid>
        </Fade>
      )}

      {/* Empty State */}
      {!loading && activeTab !== 2 && filteredClients.length === 0 && (
        <Paper elevation={1} sx={{ p: 6, textAlign: 'center' }}>
          <PersonIcon sx={{ fontSize: 80, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            {searchQuery || filterBy !== 'all'
              ? 'No clients found'
              : activeTab === 1 ? 'No discharged clients' : 'No clients yet'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {searchQuery || filterBy !== 'all' 
              ? 'Try adjusting your search or filter criteria'
              : activeTab === 1
                ? 'Clients appear here once the exit date on their Exit Form is reached'
                : 'Get started by adding your first client'
            }
          </Typography>
          {activeTab !== 1 && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleOpenModal}
              size="large"
            >
              Add New Client
            </Button>
          )}
        </Paper>
      )}

      {/* New Client Modal */}
      <Dialog 
        open={newClientModal} 
        onClose={handleCloseModal}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: { 
            minHeight: '80vh',
            maxHeight: '90vh'
          }
        }}
      >
        <DialogTitle sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white'
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <PersonIcon sx={{ mr: 1 }} />
            New Client Intake
          </Box>
          <IconButton 
            onClick={handleCloseModal}
            sx={{ color: 'white' }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        
        <DialogContent sx={{ p: 0 }}>
          <NewClient onClientCreated={handleClientCreated} />
        </DialogContent>
      </Dialog>

      {/* Edit Client Modal */}
      <Dialog 
        open={editClientModal} 
        onClose={handleCloseEditModal}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: { 
            minHeight: '80vh',
            maxHeight: '90vh'
          }
        }}
      >
        <DialogTitle sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white'
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <EditIcon sx={{ mr: 1 }} />
            Edit Client Information
            {editingClientID && (
              <Typography variant="caption" sx={{ ml: 1, opacity: 0.8 }}>
                (ID: {editingClientID})
              </Typography>
            )}
          </Box>
          <IconButton 
            onClick={handleCloseEditModal}
            sx={{ color: 'white' }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        
        <DialogContent sx={{ p: 0 }}>
          {editingClientData ? (
            <NewClient 
              editMode={true}
              clientData={editingClientData}
              onClientCreated={handleClientUpdated}
            />
          ) : (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <CircularProgress />
              <Typography sx={{ mt: 2 }}>Loading client data...</Typography>
            </Box>
          )}
        </DialogContent>
      </Dialog>

      <ReadmitDialog
        client={readmitClient}
        onClose={() => setReadmitClient(null)}
        onReadmitted={handleReadmitted}
      />

      {/* Success Notification */}
      <Snackbar
        open={showSuccess}
        autoHideDuration={4000}
        onClose={handleCloseSuccess}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert 
          onClose={handleCloseSuccess} 
          severity="success" 
          sx={{ width: '100%' }}
        >
          {successMessage}
        </Alert>
      </Snackbar>

      <Dialog 
        open={showDebugModal} 
        onClose={() => setShowDebugModal(false)}
        maxWidth="xl"
        fullWidth
      >
        <NavigationDebugger />
      </Dialog>
    </Box>
  );
};

export default DashboardClient;