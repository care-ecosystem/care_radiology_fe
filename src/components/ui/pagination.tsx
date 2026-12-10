import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PLUGIN_SLUG } from "@/constants";
import { cn } from "@/lib/utils";

interface PaginationProps {
  data: { totalCount: number };
  onChange: (page: number, rowsPerPage: number) => void;
  defaultPerPage: number;
  cPage: number;
  className?: string;
}

const Pagination = ({
  className = "mx-auto my-4",
  data,
  onChange,
  defaultPerPage,
  cPage,
}: PaginationProps) => {
  const { t } = useTranslation(PLUGIN_SLUG);
  const rowsPerPage = defaultPerPage || 3;
  const currentPage = cPage || 1;

  const getPageNumbers = () => {
    const totalPage = Math.ceil(data.totalCount / rowsPerPage);
    if (totalPage === 0) return [1];

    const pageNumbers = [];

    if (currentPage === 1 && currentPage === totalPage) {
      pageNumbers.push(currentPage);
    } else if (currentPage === totalPage) {
      let tempPage = currentPage;
      let pageLimit = 3;
      while (tempPage >= 1 && pageLimit > 0) {
        pageNumbers.push(tempPage);
        tempPage--;
        pageLimit--;
      }
    } else {
      pageNumbers.push(currentPage);
      if (currentPage > 1) {
        pageNumbers.push(currentPage - 1);
        if (currentPage + 1 <= totalPage) {
          pageNumbers.push(currentPage + 1);
        }
      } else {
        pageNumbers.push(currentPage + 1);
        if (currentPage + 2 <= totalPage) {
          pageNumbers.push(currentPage + 2);
        }
      }
    }
    return pageNumbers.sort((a, b) => a - b);
  };

  const totalCount = data.totalCount;
  if (!totalCount || totalCount <= rowsPerPage) {
    return null;
  }
  const totalPage = Math.ceil(totalCount / rowsPerPage);
  const pageNumbers = getPageNumbers();

  const goToPage = (page: number) => onChange(page, rowsPerPage);

  return (
    <nav
      role="navigation"
      aria-label={t("radiology_pagination")}
      className={cn("mx-auto flex w-full justify-center", className)}
    >
      <ul className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-center">
        <li className="hidden sm:block">
          <NavButton
            id="first-page"
            tooltip={t("radiology_pagination_first_page")}
            onClick={() => goToPage(1)}
            disabled={currentPage === 1}
          >
            <ChevronsLeft />
          </NavButton>
        </li>
        <li className="sm:hidden">
          <NavButton
            id="prev-page"
            tooltip={t("radiology_pagination_previous_page")}
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            <ChevronLeft />
          </NavButton>
        </li>
        <li className="hidden sm:block">
          <NavButton
            id="prev-pages"
            tooltip={t("radiology_pagination_previous_page")}
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            <ChevronLeft />
          </NavButton>
        </li>
        {pageNumbers.map((page) => (
          <li key={page} className="hidden sm:block">
            <NavButton
              id={`page-${page}`}
              onClick={() => goToPage(page)}
              selected={currentPage === page}
              tooltip={t("radiology_pagination_go_to_page", { page })}
            >
              {page}
            </NavButton>
          </li>
        ))}
        <li className="sm:hidden">
          <NavButton
            id="next-page"
            tooltip={t("radiology_pagination_next_page")}
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPage}
          >
            <ChevronRight />
          </NavButton>
        </li>
        <li className="hidden sm:block">
          <NavButton
            id="next-pages"
            tooltip={t("radiology_pagination_next_page")}
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPage}
          >
            <ChevronRight />
          </NavButton>
        </li>
        <li className="hidden sm:block">
          <NavButton
            id="last-page"
            tooltip={t("radiology_pagination_last_page")}
            onClick={() => goToPage(totalPage)}
            disabled={currentPage === totalPage}
          >
            <ChevronsRight />
          </NavButton>
        </li>
      </ul>
    </nav>
  );
};

export default Pagination;

interface NavButtonProps {
  id?: string;
  onClick: () => void;
  children: React.ReactNode;
  tooltip: string;
  disabled?: boolean | undefined;
  selected?: boolean | undefined;
}

const NavButton = (props: NavButtonProps) => {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          id={props.id}
          disabled={props.disabled}
          onClick={props.onClick}
          aria-label={props.tooltip}
          aria-current={props.selected ? "page" : undefined}
          data-active={props.selected || undefined}
          className={cn(
            "inline-flex size-12 shrink-0 items-center justify-center rounded-[min(var(--radius-md),10px)] border border-transparent bg-clip-padding text-sm font-semibold tracking-wide whitespace-nowrap text-foreground transition select-none outline-0 md:size-10",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
            "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            props.selected
              ? "border-stronger-border bg-background shadow-xs hover:bg-muted active:bg-muted/80 dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
              : "hover:bg-muted-background active:bg-muted dark:hover:bg-muted",
          )}
        >
          {props.children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{props.tooltip}</TooltipContent>
    </Tooltip>
  );
};
