"use client";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import { MoreHorizontal, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { send } from "../coach/form-kit";
import { showError, showSuccess } from "../../lib/toast";

/**
 * The building blocks of the admin console: tables with search and paging,
 * a "⋯" menu on each row, modal forms and confirmations.
 */

// ---------------------------------------------------------------- requests

/** Calls an admin API, shows a toast, and refreshes the page's data. Throws so a dialog can show the error. */
export function useAdminApi() {
  const router = useRouter();
  return async function call<T = unknown>(url: string, method: string, body?: unknown, success?: string): Promise<T> {
    try {
      const data = (await send(url, method, body)) as T;
      if (success) showSuccess(success);
      router.refresh();
      return data;
    } catch (error) {
      throw error instanceof Error ? error : new Error("Something went wrong. Try again.");
    }
  };
}

/** Runs a quick action from a menu, with the error as a toast. */
export function useQuickAction() {
  const call = useAdminApi();
  return (url: string, method: string, body: unknown, success: string) =>
    call(url, method, body, success).catch((error: Error) => {
      showError(error.message);
    });
}

// ---------------------------------------------------------------- chips

const CHIP_COLOURS = {
  neutral: { bg: "rgba(245,243,238,0.08)", fg: "#D6D3CC" },
  gold: { bg: "rgba(245,184,61,0.16)", fg: "#F5B83D" },
  green: { bg: "rgba(52,211,153,0.14)", fg: "#6EE7B7" },
  red: { bg: "rgba(248,113,113,0.15)", fg: "#FCA5A5" },
  blue: { bg: "rgba(96,165,250,0.15)", fg: "#93C5FD" },
  purple: { bg: "rgba(192,132,252,0.15)", fg: "#D8B4FE" },
} as const;
export type ChipTone = keyof typeof CHIP_COLOURS;

export function StatusChip({ label, tone = "neutral", dot }: { label: string; tone?: ChipTone; dot?: boolean }) {
  const colour = CHIP_COLOURS[tone];
  return (
    <Chip
      size="small"
      label={
        <span className="inline-flex items-center gap-1.5">
          {dot ? <span className="inline-block size-1.5 rounded-full" style={{ background: colour.fg }} /> : null}
          {label}
        </span>
      }
      sx={{ bgcolor: colour.bg, color: colour.fg, fontWeight: 500, height: 24, borderRadius: "999px" }}
    />
  );
}

/** A round picture, or initials when there's none. */
export function Avatar({ name, imageUrl, size = 32 }: { name: string; imageUrl?: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return imageUrl ? (
    <img src={imageUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-gold/15 text-xs font-semibold text-gold"
      style={{ width: size, height: size }}
    >
      {initials || "?"}
    </span>
  );
}

// ---------------------------------------------------------------- row menu

export type RowAction = {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Draws a line above this item. */
  divider?: boolean;
};

/** The "⋯" button at the end of a row. */
export function RowActions({ actions, label = "Actions" }: { actions: RowAction[]; label?: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const router = useRouter();
  if (!actions.length) return null;
  return (
    <>
      <IconButton
        size="small"
        aria-label={label}
        aria-haspopup="menu"
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
        sx={{ color: "text.secondary" }}
      >
        <MoreHorizontal size={18} />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        onClick={(event) => event.stopPropagation()}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 210, border: "1px solid rgba(245,243,238,0.1)" } } }}
      >
        {actions.flatMap((action, index) => [
          action.divider && index > 0 ? <Divider key={`d${index}`} /> : null,
          <MenuItem
            key={action.label}
            disabled={action.disabled}
            onClick={() => {
              setAnchor(null);
              if (action.href) router.push(action.href);
              else action.onClick?.();
            }}
            sx={action.danger ? { color: "error.main" } : undefined}
          >
            {action.icon ? <ListItemIcon sx={{ color: "inherit", minWidth: 32 }}>{action.icon}</ListItemIcon> : null}
            <ListItemText>{action.label}</ListItemText>
          </MenuItem>,
        ])}
      </Menu>
    </>
  );
}

// ---------------------------------------------------------------- tables

export type Column<T> = {
  key: string;
  label: string;
  render: (row: T) => React.ReactNode;
  align?: "left" | "right" | "center";
  width?: number | string;
  /** Hidden on phones to keep the table readable. */
  hideOnMobile?: boolean;
};

export type TableFilter<T> = { value: string; label: string; test: (row: T) => boolean };

/**
 * A table for lists the page already has in full: search, quick filters and
 * paging happen in the browser.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  actions,
  searchText,
  searchPlaceholder = "Search",
  filters,
  emptyTitle,
  emptyBody,
  onRowClick,
  pageSize = 15,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  actions?: (row: T) => RowAction[];
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: TableFilter<T>[];
  emptyTitle: string;
  emptyBody: string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const phone = useMediaQuery("(max-width:767px)");

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const active = filters?.find((f) => f.value === filter);
    return rows.filter(
      (row) => (!active || active.test(row)) && (!needle || !searchText || searchText(row).toLowerCase().includes(needle))
    );
  }, [rows, query, filter, filters, searchText]);
  const visibleColumns = columns.filter((c) => !(phone && c.hideOnMobile));
  const lastPage = Math.max(0, Math.ceil(shown.length / pageSize) - 1);
  const current = Math.min(page, lastPage);

  return (
    <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden", bgcolor: "#121212" }}>
      {(searchText || filters?.length) && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", p: 2, borderBottom: "1px solid", borderColor: "divider" }}>
          {searchText ? (
            <TextField
              size="small"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
              }}
              placeholder={searchPlaceholder}
              sx={{ flex: "1 1 220px", maxWidth: 360 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                },
                htmlInput: { "aria-label": searchPlaceholder },
              }}
            />
          ) : null}
          {filters?.length ? (
            <ToggleButtonGroup
              size="small"
              exclusive
              value={filter}
              onChange={(_event, value) => {
                if (value) {
                  setFilter(value);
                  setPage(0);
                }
              }}
              aria-label="Filter"
            >
              <ToggleButton value="all" sx={{ px: 1.5, textTransform: "none" }}>
                All ({rows.length})
              </ToggleButton>
              {filters.map((f) => (
                <ToggleButton key={f.value} value={f.value} sx={{ px: 1.5, textTransform: "none" }}>
                  {f.label} ({rows.filter(f.test).length})
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          ) : null}
        </Box>
      )}
      {shown.length ? (
        <>
          <TableContainer>
            <Table size="small" sx={{ "& td, & th": { borderColor: "divider" }, "& td": { py: 1.25 } }}>
              <TableHead>
                <TableRow>
                  {visibleColumns.map((column) => (
                    <TableCell
                      key={column.key}
                      align={column.align}
                      sx={{ width: column.width, color: "text.secondary", fontSize: 12, fontWeight: 500, whiteSpace: "nowrap" }}
                    >
                      {column.label}
                    </TableCell>
                  ))}
                  {actions ? <TableCell align="right" sx={{ width: 56, position: "sticky", right: 0, bgcolor: "#121212", px: 1, zIndex: 3 }} aria-label="Actions" /> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.slice(current * pageSize, (current + 1) * pageSize).map((row) => (
                  <TableRow
                    key={rowKey(row)}
                    hover
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    sx={onRowClick ? { cursor: "pointer" } : undefined}
                  >
                    {visibleColumns.map((column) => (
                      <TableCell key={column.key} align={column.align} sx={{ fontSize: 14 }}>
                        {column.render(row)}
                      </TableCell>
                    ))}
                    {actions ? (
                      <TableCell align="right" sx={{ position: "sticky", right: 0, bgcolor: "#121212", px: 1, zIndex: 1 }} onClick={(event) => event.stopPropagation()}>
                        <RowActions actions={actions(row)} />
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {shown.length > pageSize ? (
            <TablePagination
              component="div"
              count={shown.length}
              page={current}
              rowsPerPage={pageSize}
              rowsPerPageOptions={[pageSize]}
              onPageChange={(_event, next) => setPage(next)}
            />
          ) : null}
        </>
      ) : (
        <EmptyBlock title={rows.length ? "Nothing matches" : emptyTitle} body={rows.length ? "Try another search or filter." : emptyBody} />
      )}
    </Paper>
  );
}

export function EmptyBlock({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-base font-medium text-bone">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-ash">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------- server-paged lists

/**
 * Search box and filters that live in the address bar, for lists the server
 * pages (people, the audit log). Changing one goes back to page 1.
 */
export function UrlFilters({
  searchPlaceholder = "Search",
  selects = [],
}: {
  searchPlaceholder?: string;
  selects?: { param: string; label: string; options: { value: string; label: string }[] }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.get("q") ?? "");

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }

  useEffect(() => {
    if (query === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => update({ q: query.trim() }), 350);
    return () => clearTimeout(timer);
    // Only the typed text should restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center" }}>
      <TextField
        size="small"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={searchPlaceholder}
        sx={{ flex: "1 1 240px", maxWidth: 380 }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} />
              </InputAdornment>
            ),
            endAdornment: pending ? (
              <InputAdornment position="end">
                <CircularProgress size={14} />
              </InputAdornment>
            ) : null,
          },
          htmlInput: { "aria-label": searchPlaceholder },
        }}
      />
      {selects.map((select) => (
        <TextField
          key={select.param}
          select
          size="small"
          label={select.label}
          value={params.get(select.param) ?? ""}
          onChange={(event) => update({ [select.param]: event.target.value })}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">All</MenuItem>
          {select.options.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      ))}
    </Box>
  );
}

/** "Page 2 of 9" with links, keeping the other filters. */
export function Pager({ page, pages, total, noun }: { page: number; pages: number; total: number; noun: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const href = (to: number) => {
    const next = new URLSearchParams(params.toString());
    if (to > 1) next.set("page", String(to));
    else next.delete("page");
    return `${pathname}${next.size ? `?${next}` : ""}`;
  };
  const link = "rounded-full px-3 py-1.5 text-sm ring-1 ring-white/15 hover:ring-gold/60";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-ash">
      <span>
        {total.toLocaleString()} {noun}
        {pages > 1 ? ` · page ${page} of ${pages}` : ""}
      </span>
      {pages > 1 ? (
        <span className="flex gap-2">
          {page > 1 ? (
            <Link href={href(page - 1)} className={link} scroll={false}>
              Previous
            </Link>
          ) : null}
          {page < pages ? (
            <Link href={href(page + 1)} className={link} scroll={false}>
              Next
            </Link>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- dialogs

/**
 * A form in a modal. `onSubmit` gets the form's fields; throw to show an
 * error and keep the dialog open, return normally to close it.
 */
export function FormDialog({
  open,
  title,
  description,
  submitLabel,
  onClose,
  onSubmit,
  children,
  maxWidth = "sm",
  danger,
  stayOpen,
}: {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (data: FormData, form: HTMLFormElement) => Promise<void> | void;
  children?: React.ReactNode;
  maxWidth?: "xs" | "sm" | "md" | "lg";
  danger?: boolean;
  /** Keep the dialog open after a successful submit (for adding several things). */
  stayOpen?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const phone = useMediaQuery("(max-width:599px)");

  function close() {
    if (busy) return;
    setError("");
    onClose();
  }

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth={maxWidth} fullScreen={phone} scroll="paper">
      <form
        noValidate={false}
        className="flex max-h-full flex-col"
        style={{ minHeight: 0 }}
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          try {
            await onSubmit(new FormData(event.currentTarget), event.currentTarget);
            setBusy(false);
            if (!stayOpen) onClose();
          } catch (caught) {
            setBusy(false);
            setError(caught instanceof Error ? caught.message : "Something went wrong.");
          }
        }}
      >
        <DialogTitle sx={{ pb: description ? 0.5 : 2 }}>{title}</DialogTitle>
        <DialogContent dividers={Boolean(children)} sx={{ display: "flex", flexDirection: "column", gap: 2.25, pt: "16px !important" }}>
          {description ? <DialogContentText sx={{ fontSize: 14 }}>{description}</DialogContentText> : null}
          {children}
          {error ? (
            <Alert severity="error" variant="outlined">
              {error}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={close} color="inherit" disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" color={danger ? "error" : "primary"} disabled={busy} startIcon={busy ? <CircularProgress size={14} color="inherit" /> : null}>
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/**
 * Asks before something risky. With `typeToConfirm`, the button only works
 * once that text is typed; with `reasonLabel`, a reason can be given; with
 * `passkey`, the account passkey must be entered (the server checks it).
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger = true,
  typeToConfirm,
  reasonLabel,
  passkey = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  typeToConfirm?: string;
  reasonLabel?: string;
  passkey?: boolean;
  onClose: () => void;
  onConfirm: (input: { confirm: string; reason: string; passkey: string }) => Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const matches = !typeToConfirm || typed.trim().toLowerCase() === typeToConfirm.trim().toLowerCase();
  return (
    <FormDialog
      open={open}
      title={title}
      description={body}
      submitLabel={confirmLabel}
      danger={danger}
      maxWidth="xs"
      onClose={() => {
        setTyped("");
        onClose();
      }}
      onSubmit={async (data) => {
        if (!matches) throw new Error(`Type “${typeToConfirm}” to confirm.`);
        const key = String(data.get("passkey") ?? "");
        if (passkey && !key.trim()) throw new Error("Enter the account passkey.");
        await onConfirm({ confirm: typed, reason: String(data.get("reason") ?? ""), passkey: key });
        setTyped("");
      }}
    >
      {reasonLabel ? <TextField name="reason" label={reasonLabel} size="small" multiline minRows={2} fullWidth /> : null}
      {passkey ? (
        <TextField
          name="passkey"
          type="password"
          label="Account passkey"
          helperText="Only the people allowed to suspend or delete accounts know it."
          size="small"
          fullWidth
          autoComplete="off"
          slotProps={{ htmlInput: { "data-1p-ignore": true, "data-lpignore": "true" } }}
        />
      ) : null}
      {typeToConfirm ? (
        <TextField
          label={`Type “${typeToConfirm}” to confirm`}
          size="small"
          fullWidth
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
        />
      ) : null}
    </FormDialog>
  );
}

// ---------------------------------------------------------------- small bits

export function CreateButton({ label, onClick, icon }: { label: string; onClick: () => void; icon?: React.ReactNode }) {
  return (
    <Button variant="contained" onClick={onClick} startIcon={icon} sx={{ height: 40, px: 2.5 }}>
      {label}
    </Button>
  );
}

export function When({ iso, relative = true }: { iso: string | null; relative?: boolean }) {
  if (!iso) return <span className="text-smoke">Never</span>;
  const date = new Date(iso);
  const full = date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
  return (
    <Tooltip title={`${full} (Lagos)`}>
      <span className="whitespace-nowrap">{relative ? timeAgo(date) : full}</span>
    </Tooltip>
  );
}

export function timeAgo(date: Date, now = Date.now()) {
  const seconds = Math.round((now - date.getTime()) / 1000);
  if (seconds < 0) {
    const ahead = -seconds;
    if (ahead < 3600) return `in ${Math.max(1, Math.round(ahead / 60))} min`;
    if (ahead < 86400) return `in ${Math.round(ahead / 3600)} h`;
    const days = Math.round(ahead / 86400);
    return `in ${days} ${days === 1 ? "day" : "days"}`;
  }
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  if (seconds < 86400 * 30) {
    const days = Math.round(seconds / 86400);
    return days === 1 ? "yesterday" : `${days} days ago`;
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
