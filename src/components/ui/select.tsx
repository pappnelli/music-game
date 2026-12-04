"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Dialog as DialogPrimitive, Popover as PopoverPrimitive, Select as SelectPrimitive } from "radix-ui";
import { ChevronDown, ChevronUp, Search } from "lucide-react";

import { useField } from "@/components/ui/field";
import { controlClass } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  /** Second, quieter line. */
  hint?: string;
  icon?: ReactNode;
  /** Any CSS colour: shown as a dot (team and label colours). */
  color?: string;
  disabled?: boolean;
}

export interface SelectOptionGroup {
  group: string;
  options: SelectOption[];
}

export type SelectItems = (SelectOption | SelectOptionGroup)[];

export interface SelectProps {
  options: SelectItems;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  /** Adds a filter box. On by default for long lists. */
  searchable?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** Submits the value with the surrounding form. */
  name?: string;
  icon?: ReactNode;
  className?: string;
  id?: string;
  "aria-label"?: string;
}

// Radix reserves the empty string for "nothing chosen", but "All genres" is a real choice.
const EMPTY = "__none__";
const encode = (value: string) => (value === "" ? EMPTY : value);
const decode = (value: string) => (value === EMPTY ? "" : value);

function asGroups(items: SelectItems): SelectOptionGroup[] {
  const groups: SelectOptionGroup[] = [];
  let loose: SelectOptionGroup | undefined;
  for (const item of items) {
    if ("group" in item) {
      groups.push(item);
      loose = undefined;
    } else {
      if (!loose) groups.push((loose = { group: "", options: [] }));
      loose.options.push(item);
    }
  }
  return groups.filter((group) => group.options.length);
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();

const triggerClass = cn(
  controlClass,
  "group/select flex h-11 cursor-pointer items-center gap-2 rounded-full pr-2 pl-4 text-left text-sm shadow-press-sm active:translate-y-0.5 active:shadow-none data-[state=open]:border-primary aria-expanded:border-primary",
);
const panelClass =
  "z-(--z-popover) overflow-hidden rounded-lg border-2 border-primary/30 bg-popover text-popover-foreground shadow-press-lg backdrop-blur-xl";
const floatClass =
  "animate-in fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95";
const itemClass =
  "relative flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md py-2 pr-9 pl-3 text-sm font-bold outline-none select-none animate-item-in [animation-delay:calc(var(--i)*25ms)]";
const groupClass = "px-3 pt-2 pb-1 text-[0.7rem] font-extrabold tracking-wide text-muted-foreground uppercase";

const Bar = () => <span aria-hidden className="block h-1.5 shrink-0 bg-gradient-to-r from-primary via-secondary to-accent" />;

/** Delay index for the cascading entrance; capped so long lists never feel slow. */
const cascade = (index: number) => ({ "--i": Math.min(index, 8) }) as CSSProperties;

function OptionBody({ option }: { option: SelectOption }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {option.color && <span aria-hidden className="size-4 shrink-0 rounded-full border-2 border-card" style={{ background: option.color }} />}
      {option.icon}
      <span className="min-w-0">
        <span className="block truncate">{option.label}</span>
        {option.hint && <span className="block truncate text-xs font-semibold text-muted-foreground">{option.hint}</span>}
      </span>
    </span>
  );
}

/** The selection mark: a little record. */
const Dot = () => <span aria-hidden className="block size-4 rounded-full border-4 border-primary bg-primary-foreground animate-pop-in-fast" />;

/** The list used by the searchable drop-down and by the phone sheet, with its own keyboard handling. */
function ListBox({ groups, value, search, onPick, label }: {
  groups: SelectOptionGroup[];
  value: string;
  search: boolean;
  onPick: (value: string) => void;
  label: string;
}) {
  const tx = useT();
  const id = useId();
  const [query, setQuery] = useState("");
  const shown = groups
    .map((group) => ({ ...group, options: group.options.filter((option) => plain(`${option.label} ${option.hint ?? ""} ${group.group}`).includes(plain(query))) }))
    .filter((group) => group.options.length);
  const flat = shown.flatMap((group) => group.options);
  const [active, setActive] = useState(() => Math.max(0, flat.findIndex((option) => option.value === value)));
  const list = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);

  function onKeyDown(event: KeyboardEvent) {
    const to = ({ ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: flat.length - 1 } as Record<string, number>)[event.key];
    if (to !== undefined) {
      event.preventDefault();
      const next = Math.max(0, Math.min(flat.length - 1, to));
      setActive(next);
      list.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" || (event.key === " " && !search)) {
      event.preventDefault();
      const option = flat[active];
      if (option && !option.disabled) onPick(option.value);
    }
  }

  const activeId = flat[active] ? `${id}-${active}` : undefined;

  return (
    <>
      {search && (
        <div className="relative shrink-0 p-2 pb-1">
          <Search className="pointer-events-none absolute top-1/2 left-5 z-10 size-4 -translate-y-1/3 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            placeholder={tx("Keresés…")}
            aria-label={tx("Keresés…")}
            aria-controls={id}
            aria-activedescendant={activeId}
            className={cn(controlClass, "h-11 rounded-full pr-3 pl-10 text-sm")}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
          />
        </div>
      )}
      <div
        ref={(node) => {
          list.current = node;
          // The chosen row is brought into view once, when the list appears.
          if (node && !scrolled.current) {
            scrolled.current = true;
            node.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
          }
        }}
        id={id}
        role="listbox"
        tabIndex={search ? -1 : 0}
        data-autofocus={search ? undefined : ""}
        aria-label={label}
        aria-activedescendant={activeId}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 outline-none"
      >
        {shown.map((group) => (
          <div key={group.group || "-"} role="group" aria-label={group.group || undefined}>
            {group.group && <div className={groupClass} aria-hidden>{group.group}</div>}
            {group.options.map((option) => {
              const at = flat.indexOf(option);
              const selected = option.value === value;
              return (
                <div
                  key={option.value}
                  id={`${id}-${at}`}
                  data-index={at}
                  data-value={option.value}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={option.disabled || undefined}
                  style={cascade(at)}
                  className={cn(itemClass, selected && "bg-primary/10 text-primary", at === active && "bg-primary/20", option.disabled && "pointer-events-none opacity-50")}
                  onPointerMove={() => setActive(at)}
                  onClick={() => onPick(option.value)}
                >
                  <OptionBody option={option} />
                  {selected && <span className="absolute right-3"><Dot /></span>}
                </div>
              );
            })}
          </div>
        ))}
        {!flat.length && <p className="p-4 text-center text-sm font-semibold text-muted-foreground">{tx("Nincs találat.")}</p>}
      </div>
    </>
  );
}

// Focus goes to the list, not the filter box, so phones do not throw up a keyboard unasked.
function focusList(event: Event) {
  const target = (event.target as HTMLElement | null)?.querySelector<HTMLElement>("[data-autofocus]");
  if (!target) return;
  event.preventDefault();
  target.focus();
}

/**
 * The app's own drop-down: a floating card on larger screens, a bottom sheet with big rows on
 * phones, and a filter box whenever the list is long. Replaces every native `<select>`.
 */
export function Select({
  options, value, defaultValue, onValueChange, placeholder, searchable, disabled, required, name, icon, className, id,
  "aria-label": ariaLabel,
}: SelectProps) {
  const field = useField();
  const phone = useMediaQuery("(max-width: 39.99rem)");
  const groups = asGroups(options);
  const flat = groups.flatMap((group) => group.options);
  const [own, setOwn] = useState(defaultValue ?? flat[0]?.value ?? "");
  const [open, setOpen] = useState(false);
  const current = value ?? own;
  const selected = flat.find((option) => option.value === current);
  const search = searchable ?? flat.length > 8;
  const title = (typeof field?.label === "string" ? field.label : ariaLabel) ?? placeholder ?? "";

  function pick(next: string) {
    setOwn(next);
    setOpen(false);
    if (next !== current) onValueChange?.(next);
  }

  const triggerProps = {
    id: id ?? field?.id,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabel ? undefined : field?.labelId,
    "aria-describedby": field?.describedBy,
    "aria-invalid": field?.invalid || undefined,
    "aria-required": required || undefined,
    "data-slot": "select-trigger",
    "data-value": current,
    disabled,
    className: cn(triggerClass, className),
  };
  const face = (
    <>
      {icon}
      <span className={cn("flex min-w-0 flex-1 items-center", !selected && "text-muted-foreground")}>
        {selected ? <OptionBody option={{ ...selected, hint: undefined }} /> : <span className="truncate">{placeholder}</span>}
      </span>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <ChevronDown className="size-4 transition-transform duration-300 ease-pop group-aria-expanded/select:rotate-180" aria-hidden />
      </span>
    </>
  );
  const hidden = name && <input type="hidden" name={name} value={current} />;

  if (phone) {
    return (
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Trigger asChild>
          {/* Radix adds aria-expanded and aria-controls to its trigger. */}
          {/* eslint-disable-next-line jsx-a11y/role-has-required-aria-props */}
          <button type="button" role="combobox" {...triggerProps}>{face}</button>
        </DialogPrimitive.Trigger>
        {hidden}
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-(--z-popover) bg-[#140a2b]/60 backdrop-blur-sm animate-in fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onOpenAutoFocus={focusList}
            className={cn(panelClass, "fixed inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-b-none border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] animate-in slide-in-from-bottom duration-300 ease-out data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=closed]:duration-150")}
          >
            <Bar />
            <DialogPrimitive.Title className="shrink-0 px-5 pt-3 pb-1 text-base font-black">{title}</DialogPrimitive.Title>
            <ListBox groups={groups} value={current} search={search} onPick={pick} label={title} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }

  if (search) {
    return (
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen} modal>
        <PopoverPrimitive.Trigger asChild>
          {/* Radix adds aria-expanded and aria-controls to its trigger. */}
          {/* eslint-disable-next-line jsx-a11y/role-has-required-aria-props */}
          <button type="button" role="combobox" {...triggerProps}>{face}</button>
        </PopoverPrimitive.Trigger>
        {hidden}
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            sideOffset={8}
            align="start"
            collisionPadding={12}
            className={cn(panelClass, floatClass, "flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) min-w-64 origin-(--radix-popover-content-transform-origin) flex-col")}
          >
            <Bar />
            <ListBox groups={groups} value={current} search onPick={pick} label={title} />
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    );
  }

  return (
    <>
      <SelectPrimitive.Root
        value={selected ? encode(current) : ""}
        onValueChange={(next) => pick(decode(next))}
        open={open}
        onOpenChange={setOpen}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger {...triggerProps}>{face}</SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={8}
            collisionPadding={12}
            className={cn(panelClass, floatClass, "flex max-h-[min(24rem,var(--radix-select-content-available-height))] w-(--radix-select-trigger-width) min-w-48 origin-(--radix-select-content-transform-origin) flex-col")}
          >
            <Bar />
            <SelectPrimitive.ScrollUpButton className="flex justify-center py-1 text-primary"><ChevronUp className="size-4" /></SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="p-1.5">
              {groups.map((group) => (
                <SelectPrimitive.Group key={group.group || "-"}>
                  {group.group && <SelectPrimitive.Label className={groupClass}>{group.group}</SelectPrimitive.Label>}
                  {group.options.map((option) => (
                    <SelectPrimitive.Item
                      key={option.value}
                      value={encode(option.value)}
                      data-value={option.value}
                      textValue={option.label}
                      disabled={option.disabled}
                      style={cascade(flat.indexOf(option))}
                      className={cn(itemClass, "data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-primary/20 data-[state=checked]:text-primary")}
                    >
                      <SelectPrimitive.ItemText><OptionBody option={option} /></SelectPrimitive.ItemText>
                      <SelectPrimitive.ItemIndicator className="absolute right-3"><Dot /></SelectPrimitive.ItemIndicator>
                    </SelectPrimitive.Item>
                  ))}
                </SelectPrimitive.Group>
              ))}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex justify-center py-1 text-primary"><ChevronDown className="size-4" /></SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {hidden}
    </>
  );
}
