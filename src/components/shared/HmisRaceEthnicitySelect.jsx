// HUD HMIS 3.04 Race and Ethnicity: select all that apply.
// Value is the stored string (selections joined with "|"), or '' for none.
// "Client doesn't know", "Client prefers not to answer" and "Data not collected"
// can't be combined with anything else, so picking one clears the rest.
import React from 'react';
import PropTypes from 'prop-types';
import { Checkbox, FormControl, FormControlLabel, FormGroup, FormHelperText, FormLabel } from '@mui/material';
import {
  hmisMissingResponses,
  hmisRaceEthnicityList,
  hmisRaceEthnicitySeparator,
} from 'src/data/arrayList';

export const splitRaceEthnicity = (value) =>
  (Array.isArray(value) ? value : String(value || '').split(hmisRaceEthnicitySeparator))
    .map((v) => v.trim())
    .filter(Boolean);

// Returns the new stored string after toggling one option.
export const toggleRaceEthnicity = (value, option) => {
  const current = splitRaceEthnicity(value);
  let next;
  if (current.includes(option)) {
    next = current.filter((v) => v !== option);
  } else if (hmisMissingResponses.includes(option)) {
    next = [option];
  } else {
    next = [...current.filter((v) => !hmisMissingResponses.includes(v)), option];
  }
  // Keep HUD order so the same selections always save as the same string
  return hmisRaceEthnicityList.filter((v) => next.includes(v)).join(hmisRaceEthnicitySeparator);
};

const HmisRaceEthnicitySelect = ({ value, onChange, disabled = false, label = 'Race and Ethnicity' }) => {
  const selected = splitRaceEthnicity(value);
  return (
    <FormControl component="fieldset" disabled={disabled} fullWidth>
      <FormLabel component="legend">{label}</FormLabel>
      <FormHelperText sx={{ mx: 0 }}>
        Select all that apply, as the client self-identifies. Never guess from appearance or name.
      </FormHelperText>
      <FormGroup row>
        {hmisRaceEthnicityList.map((option) => (
          <FormControlLabel
            key={option}
            sx={{ width: { xs: '100%', sm: '50%', md: '33%' }, mr: 0 }}
            control={
              <Checkbox
                checked={selected.includes(option)}
                onChange={() => onChange(toggleRaceEthnicity(value, option))}
                inputProps={{ 'data-testid': `race-ethnicity-${option}` }}
              />
            }
            label={option}
          />
        ))}
      </FormGroup>
    </FormControl>
  );
};

HmisRaceEthnicitySelect.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.array]),
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  label: PropTypes.string,
};

export default HmisRaceEthnicitySelect;
