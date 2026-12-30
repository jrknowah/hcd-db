// Section 1 > Client Face Sheet: HUD HMIS data elements staff re-enter in LA HMIS.
// Saved on dbo.Clients through PUT /api/clients/:clientID (routes/clients.js), so each
// stay has its own answers. Picklists: src/data/arrayList.js (HUD FY 2026 Data Standards).
import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch } from 'react-redux';
import {
  Alert, Box, Button, Card, CardContent, FormControl, Grid, ListSubheader, MenuItem,
  Select, TextField, Typography,
} from '@mui/material';
import {
  hmisDisablingConditionList,
  hmisMissingResponses,
  hmisPriorLivingLOSList,
  hmisPriorLivingSituationGroups,
} from '../../data/arrayList';
import HmisRaceEthnicitySelect from '../../components/shared/HmisRaceEthnicitySelect';
import { updateClient } from '../../backend/store/slices/clientSlice';

const FIELDS = [
  'clientHmisID',
  'clientRaceEthnicity',
  'clientRaceEthnicityDetail',
  'clientPriorLivingSituation',
  'clientPriorLivingLOS',
  'clientDisablingCondition',
];

const fromClient = (client) =>
  Object.fromEntries(FIELDS.map((f) => [f, client?.[f] || '']));

const HmisDataElements = ({ client }) => {
  const dispatch = useDispatch();
  const [form, setForm] = useState(() => fromClient(client));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  // Reload when a different client comes in, or when the saved values change
  // (not on every unrelated update to the selected client, which would drop edits)
  const savedKey = JSON.stringify(fromClient(client));
  useEffect(() => {
    setForm(JSON.parse(savedKey));
  }, [savedKey]);
  useEffect(() => {
    setMessage(null);
  }, [client?.clientID]);

  const readOnly = !client?.clientID || String(client.clientID).includes('~'); // previous stays
  const set = (field) => (value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      // Length of stay only applies once a living situation is chosen
      if (field === 'clientPriorLivingSituation' && (!value || hmisMissingResponses.includes(value))) {
        next.clientPriorLivingLOS = '';
      }
      return next;
    });
    setMessage(null);
  };

  const showLOS = form.clientPriorLivingSituation && !hmisMissingResponses.includes(form.clientPriorLivingSituation);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await dispatch(updateClient({ clientID: client.clientID, updates: { ...form } })).unwrap();
      setMessage({ severity: 'success', text: 'HMIS data elements saved.' });
    } catch (err) {
      setMessage({ severity: 'error', text: `Could not save: ${err?.message || err}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="outlined" sx={{ mt: 3 }}>
      <CardContent>
        <Typography variant="h6" sx={{ color: 'primary.main' }}>
          HMIS Data Elements
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          HUD HMIS Data Standards (FY 2026). Record the client&apos;s own answers; use
          &quot;Client doesn&apos;t know&quot; or &quot;Client prefers not to answer&quot; rather than guessing.
        </Typography>

        {message && (
          <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}

        <Grid container spacing={3}>
          <Grid item xs={12} sm={4}>
            <Typography>HMIS Client ID</Typography>
            <TextField
              fullWidth
              value={form.clientHmisID}
              onChange={(e) => set('clientHmisID')(e.target.value)}
              disabled={readOnly || saving}
              inputProps={{ maxLength: 50, 'data-testid': 'hmis-client-id' }}
              helperText="The client's ID in LA HMIS"
            />
          </Grid>

          <Grid item xs={12}>
            <HmisRaceEthnicitySelect
              label="Race and Ethnicity (3.04)"
              value={form.clientRaceEthnicity}
              onChange={set('clientRaceEthnicity')}
              disabled={readOnly || saving}
            />
          </Grid>
          <Grid item xs={12} sm={8}>
            <Typography>Additional Race and Ethnicity Detail (optional)</Typography>
            <TextField
              fullWidth
              value={form.clientRaceEthnicityDetail}
              onChange={(e) => set('clientRaceEthnicityDetail')(e.target.value)}
              disabled={readOnly || saving}
              inputProps={{ maxLength: 200 }}
            />
          </Grid>

          <Grid item xs={12} sm={8}>
            <Typography>Prior Living Situation (3.917): where was the client just before admission?</Typography>
            <FormControl fullWidth disabled={readOnly || saving}>
              <Select
                value={form.clientPriorLivingSituation}
                onChange={(e) => set('clientPriorLivingSituation')(e.target.value)}
                displayEmpty
                inputProps={{ 'data-testid': 'prior-living-situation' }}
              >
                <MenuItem value="">
                  <em>Not recorded</em>
                </MenuItem>
                {hmisPriorLivingSituationGroups.flatMap(({ group, options }) => [
                  <ListSubheader key={`group-${group}`}>{group}</ListSubheader>,
                  ...options.map((opt) => (
                    <MenuItem key={opt} value={opt} sx={{ whiteSpace: 'normal' }}>
                      {opt}
                    </MenuItem>
                  )),
                ])}
              </Select>
            </FormControl>
          </Grid>
          {showLOS && (
            <Grid item xs={12} sm={4}>
              <Typography>Length of stay in that situation</Typography>
              <FormControl fullWidth disabled={readOnly || saving}>
                <Select
                  value={form.clientPriorLivingLOS}
                  onChange={(e) => set('clientPriorLivingLOS')(e.target.value)}
                  displayEmpty
                >
                  {hmisPriorLivingLOSList.map((opt) => (
                    <MenuItem key={opt || 'none'} value={opt}>
                      {opt || <em>Not recorded</em>}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          )}

          <Grid item xs={12} sm={4}>
            <Typography>Disabling Condition (3.08)</Typography>
            <FormControl fullWidth disabled={readOnly || saving}>
              <Select
                value={form.clientDisablingCondition}
                onChange={(e) => set('clientDisablingCondition')(e.target.value)}
                displayEmpty
              >
                {hmisDisablingConditionList.map((opt) => (
                  <MenuItem key={opt || 'none'} value={opt}>
                    {opt || <em>Not recorded</em>}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={8}>
            <Alert severity="info" sx={{ height: '100%' }}>
              Ask about disabling conditions after admission, separately from the admission
              decision (HUD 3.08, Fair Housing). No documentation is needed to record an answer.
            </Alert>
          </Grid>
        </Grid>

        {!readOnly && (
          <Box sx={{ mt: 3, textAlign: 'right' }}>
            <Button variant="contained" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save HMIS Data'}
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

HmisDataElements.propTypes = {
  client: PropTypes.object,
};

export default HmisDataElements;
