"use client";

import { useId, useState } from "react";
import {
  IconButton,
  InputAdornment,
  TextField,
  type TextFieldProps,
} from "@mui/material";
import { Eye, EyeOff } from "lucide-react";

type PasswordFieldProps = TextFieldProps & {
  toggleLabel?: string;
};

export default function PasswordField({
  id,
  label,
  InputProps,
  toggleLabel,
  ...props
}: PasswordFieldProps) {
  const generatedId = useId();
  const [visible, setVisible] = useState(false);
  const inputId = id ?? generatedId;
  const describedField = toggleLabel ?? label ?? "password";

  return (
    <TextField
      {...props}
      id={inputId}
      label={label}
      type={visible ? "text" : "password"}
      InputProps={{
        ...InputProps,
        endAdornment: (
          <>
            {InputProps?.endAdornment}
            <InputAdornment position="end">
              <IconButton
                type="button"
                edge="end"
                aria-controls={inputId}
                aria-label={visible ? `Hide ${describedField}` : `Show ${describedField}`}
                aria-pressed={visible}
                onClick={() => setVisible((current) => !current)}
                onMouseDown={(event) => event.preventDefault()}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </IconButton>
            </InputAdornment>
          </>
        ),
      }}
    />
  );
}
