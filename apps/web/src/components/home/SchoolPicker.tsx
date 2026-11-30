import { useId, useRef, useState } from "react";
import { fieldClass } from "@/lib/formStyles";
import { filterSchools } from "@bhavano/types/assignedSchools";

/**
 * A school box with the district's schools offered under it. Whatever is typed is the answer, so a private or new school is never
 * blocked. Nothing is preselected, and the list stays alphabetical (Fair Housing: no school is put forward).
 */
export function SchoolPicker({
  label,
  value,
  options,
  maxLength,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = open ? filterSchools(options, value) : [];
  // The last row is always "Not listed".
  const rows = matches.length + 1;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function choose(index: number) {
    if (index < matches.length) onChange(matches[index]);
    else {
      // A name picked from the list is cleared so another can be typed; something already typed stays.
      if (options.includes(value)) onChange("");
      inputRef.current?.focus();
    }
    close();
  }

  function move(to: number) {
    const next = (to + rows) % rows;
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  const optionClass = (index: number) =>
    `block w-full text-left border-0 rounded-md px-2.5 py-2 text-[13px] cursor-pointer ${active === index ? "bg-surface-alt" : "bg-transparent"}`;

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        maxLength={maxLength}
        placeholder="Search or type"
        className={fieldClass}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onBlur={close}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) setOpen(true);
            else move(active < 0 ? (e.key === "ArrowDown" ? 0 : rows - 1) : active + (e.key === "ArrowDown" ? 1 : -1));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (active >= 0) choose(active);
            else close();
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            close();
          }
        }}
      />
      {open && (
        // Keeping the press from moving focus lets a click land before the box's blur closes the list.
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} list`}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-[calc(100%+6px)] left-0 right-0 z-50 max-h-[240px] overflow-y-auto rounded-[10px] border border-border bg-surface p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        >
          {matches.map((name, index) => (
            <button
              key={name}
              id={`${listId}-${index}`}
              type="button"
              role="option"
              aria-selected={name === value}
              tabIndex={-1}
              onClick={() => choose(index)}
              className={`${optionClass(index)} text-text ${name === value ? "font-bold" : ""}`}
            >
              {name}
            </button>
          ))}
          <button
            id={`${listId}-${matches.length}`}
            type="button"
            role="option"
            aria-selected={false}
            tabIndex={-1}
            onClick={() => choose(matches.length)}
            className={`${optionClass(matches.length)} text-muted ${matches.length ? "border-t border-border" : ""}`}
          >
            Not listed: type the name
          </button>
        </div>
      )}
    </div>
  );
}
