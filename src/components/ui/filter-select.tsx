import { ChevronDown, ListFilter } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface FilterSelectOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  onClear: () => void;
  options: FilterSelectOption[];
  label: string;
  allLabel: string;
  className?: string;
}

export function FilterSelect({
  value,
  onValueChange,
  onClear,
  options,
  label,
  allLabel,
  className,
}: FilterSelectProps) {
  const selected = options.find((option) => option.value === value);

  return (
    <div
      data-slot="filter-select"
      className={cn("inline-flex min-w-0", className)}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "inline-flex h-12 w-full shrink-0 items-center justify-between gap-1.5 whitespace-nowrap px-3 text-sm transition-colors md:h-10 md:px-2.5 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
            "rounded-md border border-input bg-background text-foreground shadow-2xs hover:bg-muted aria-expanded:bg-muted dark:bg-input/30 dark:hover:bg-input/50 dark:aria-expanded:bg-input/50",
            "outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
          )}
        >
          <ListFilter aria-hidden="true" />
          <span>{label}</span>
          {selected && (
            <span className="text-muted-foreground">{selected.label}</span>
          )}
          <ChevronDown aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup
            aria-label={label}
            value={value}
            onValueChange={(newValue) =>
              newValue === "" ? onClear() : onValueChange(newValue)
            }
          >
            <DropdownMenuRadioItem value="">{allLabel}</DropdownMenuRadioItem>
            {options.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
