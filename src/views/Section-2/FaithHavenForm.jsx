import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert, Box, Checkbox, CircularProgress, FormControl, FormControlLabel, FormGroup,
  FormLabel, Grid, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography
} from '@mui/material';
import { updateFormLocal, selectFormByType, selectFormLoading } from '../../backend/store/slices/authSigSlice';
import { toDateInputValue } from '../../utils/dateOnly';
import FORMS from '../../backend/config/faithHavenForms.json';

/**
 * FaithHavenForm (Section 2)
 *
 * Renders the four Faith Haven forms (Exhibit B Occupancy Agreement, C Move-In
 * Confirmation, E Participant Exit and Relocation, I Payment Responsibilities)
 * from their shared definition in
 * backend/config/faithHavenForms.json. Saving, submitting and locking are
 * handled by the form dialog in AuthSig.jsx.
 */

// Values live in Redux, so they survive switching back to the preview
const tableKey = (block, row, col) => `${block.key}_${row}_${col}`;

const keysOf = (block) => {
  if (block.type !== 'table') return block.key ? [block.key] : [];
  return Array.from({ length: block.rows }, (_, r) => block.columns.map((_c, c) => tableKey(block, r, c))).flat();
};

// What the client's record already tells us
const prefillFor = (client) => {
  const name = [client?.clientFirstName, client?.clientLastName].filter(Boolean).join(' ');
  const dob = toDateInputValue(client?.clientDOB);
  return {
    facilityName: 'Faith Haven',
    residentName: name,
    participantName: name,
    participantFirstName: client?.clientFirstName || '',
    participantLastName: client?.clientLastName || '',
    residentDOB: dob,
    participantDOB: dob,
    admissionDate: toDateInputValue(client?.clientAdmitDate),
  };
};

const isFilled = (value) => String(value ?? '').trim() !== '';

const Choice = ({ block, value, onChange }) => (
  <FormControl component="fieldset">
    <FormLabel component="legend">{block.label}</FormLabel>
    <FormGroup row={!block.stacked}>
      {block.options.map(option => (
        <FormControlLabel
          key={option}
          label={option}
          control={
            <Checkbox
              size="small"
              checked={value === option}
              onChange={() => onChange(value === option ? '' : option)}
            />
          }
        />
      ))}
    </FormGroup>
  </FormControl>
);

const Field = ({ block, value, onChange }) => {
  if (block.type === 'choice') return <Choice block={block} value={value} onChange={onChange} />;
  const isDate = block.type === 'date';
  return (
    <TextField
      fullWidth
      id={`faith-haven-${block.key}`}
      label={block.label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      type={isDate ? 'date' : 'text'}
      multiline={block.type === 'multiline'}
      minRows={block.type === 'multiline' ? 3 : undefined}
      autoComplete="off"
      InputLabelProps={isDate ? { shrink: true } : undefined}
      placeholder={block.type === 'signature' ? 'Type full legal name' : undefined}
      inputProps={block.type === 'signature' ? { maxLength: 200 } : undefined}
    />
  );
};

const FaithHavenForm = forwardRef(({ clientID, formType }, ref) => {
  const dispatch = useDispatch();
  const form = FORMS[formType];
  const saved = useSelector(selectFormByType(formType));
  const loading = useSelector(selectFormLoading(formType));
  const selectedClient = useSelector(state => state.clients?.selectedClient);

  const values = useMemo(() => {
    const client = String(selectedClient?.clientID) === String(clientID) ? selectedClient : null;
    const prefill = prefillFor(client);
    const keys = form.sections.flatMap(s => s.blocks).flatMap(keysOf);
    return Object.fromEntries(keys.map(key => [key, saved?.[key] ?? prefill[key] ?? '']));
  }, [form, saved, selectedClient, clientID]);

  const missing = form.required.filter(r => !r.anyOf.some(key => isFilled(values[key])));
  const completionPercentage = Math.round(((form.required.length - missing.length) / form.required.length) * 100);

  useImperativeHandle(ref, () => ({
    getFormData: () => ({ ...values, clientID, formType, completionPercentage })
  }));

  const setValue = (key, value) => dispatch(updateFormLocal({ formType, formData: { [key]: value } }));

  const renderBlock = (block, index) => {
    if (block.type === 'paragraph') {
      return (
        <Grid size={12} key={index}>
          <Typography variant="body2" sx={{ fontWeight: block.bold ? 700 : 400 }}>{block.text}</Typography>
        </Grid>
      );
    }
    if (block.type === 'list') {
      return (
        <Grid size={12} key={index}>
          {block.items.map(item => (
            <Typography variant="body2" key={item} sx={{ pl: 3, mb: 0.5 }}>{item}</Typography>
          ))}
        </Grid>
      );
    }
    if (block.type === 'initials') {
      return (
        <Grid size={12} key={block.key} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <TextField
            size="small"
            label="Initials"
            value={values[block.key]}
            onChange={(e) => setValue(block.key, e.target.value)}
            autoComplete="off"
            sx={{ width: 100, flexShrink: 0 }}
            inputProps={{ maxLength: 5, 'aria-label': block.label }}
          />
          <Typography variant="body2" sx={{ pt: 0.5 }}>{block.text}</Typography>
        </Grid>
      );
    }
    if (block.type === 'table') {
      return (
        <Grid size={12} key={block.key} sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow>{block.columns.map(c => <TableCell key={c}>{c}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {Array.from({ length: block.rows }, (_, r) => (
                <TableRow key={r}>
                  {block.columns.map((column, c) => {
                    const key = tableKey(block, r, c);
                    return (
                      <TableCell key={key}>
                        <TextField
                          fullWidth
                          size="small"
                          value={values[key]}
                          onChange={(e) => setValue(key, e.target.value)}
                          inputProps={{ 'aria-label': `${column}, row ${r + 1}` }}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Grid>
      );
    }
    return (
      <Grid size={{ xs: 12, sm: block.width }} key={block.key}>
        <Field block={block} value={values[block.key]} onChange={(value) => setValue(block.key, value)} />
      </Grid>
    );
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
        <CircularProgress aria-label="Loading form" />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h5" component="h3" sx={{ fontWeight: 700, mb: 2 }}>{form.exhibit}</Typography>
      {form.intro.map(text => (
        <Typography variant="body2" key={text} sx={{ mb: 2 }}>{text}</Typography>
      ))}

      <Alert severity={missing.length ? 'info' : 'success'} sx={{ mb: 3 }}>
        {missing.length
          ? `Needed before submitting: ${missing.map(r => r.label).join(', ')}.`
          : 'Everything required is filled in.'}
        {' '}Submitting locks the form. Use Save Progress until every signature you need is on it.
      </Alert>

      {form.sections.map(section => (
        <Paper variant="outlined" key={section.title} sx={{ p: 3, mb: 2 }}>
          <Typography variant="h6" component="h4" sx={{ fontWeight: 600, mb: 2 }}>{section.title}</Typography>
          <Grid container spacing={2}>{section.blocks.map(renderBlock)}</Grid>
        </Paper>
      ))}
    </Box>
  );
});

FaithHavenForm.displayName = 'FaithHavenForm';

export default FaithHavenForm;
