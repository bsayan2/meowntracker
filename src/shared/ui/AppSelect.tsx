import { Children, isValidElement, useId, type ReactNode } from "react";
import Select, { type SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";

type Props = {
  value: string | number | undefined;
  onChange: (event: SelectChangeEvent<string>) => void;
  children: ReactNode;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
};

/** Shared non-native select, keeping each screen's existing option values. */
export function AppSelect({ children, value, "aria-label": label, id, ...props }: Props) {
  const generatedId = useId();
  return <Select<string> {...props} id={id || generatedId} value={String(value ?? "")} displayEmpty fullWidth
    inputProps={{ "aria-label": label }} MenuProps={{ slotProps: { paper: { sx: { maxHeight: 320 } } } }}>
    {Children.map(children, child => {
      if (!isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>(child)) return null;
      const option = child.props;
      return <MenuItem value={String(option.value ?? option.children ?? "")} disabled={option.disabled}>{option.children}</MenuItem>;
    })}
  </Select>;
}
