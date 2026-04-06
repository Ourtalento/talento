"use client";

import {
  Autocomplete,
  CircularProgress,
  TextField,
  type SxProps,
  type Theme,
} from "@mui/material";

type CountryOption = {
  name: string;
  isoCode: string;
};

type CountryComboboxProps = {
  countries: CountryOption[];
  disabled?: boolean;
  label?: string;
  loading?: boolean;
  sx?: SxProps<Theme>;
  value: string;
  onChange: (value: string) => void;
};

export default function CountryCombobox({
  countries,
  disabled = false,
  label = "Country",
  loading = false,
  sx,
  value,
  onChange,
}: CountryComboboxProps) {
  const selectedCountry =
    countries.find((country) => country.name === value) ?? null;

  return (
    <Autocomplete
      autoHighlight
      disablePortal
      disabled={disabled}
      fullWidth
      handleHomeEndKeys
      isOptionEqualToValue={(option, currentValue) =>
        option.isoCode === currentValue.isoCode
      }
      getOptionLabel={(option) => option.name}
      loading={loading}
      noOptionsText={loading ? "Loading countries..." : "No matching countries"}
      onChange={(_, option) => onChange(option?.name ?? "")}
      options={countries}
      value={selectedCountry}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          sx={sx}
          inputProps={{
            ...params.inputProps,
            autoComplete: "country-name",
          }}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {loading ? <CircularProgress color="inherit" size={18} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  );
}
