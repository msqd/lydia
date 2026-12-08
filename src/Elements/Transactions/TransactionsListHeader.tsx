import { SearchInput } from "@msqd/lydia/Components/Inputs/SearchInput";
import { P } from "@msqd/lydia/Components/Typography/Paragraphs";
import { Section } from "@msqd/lydia/Components/Typography/Section";
import { H2 } from "@msqd/lydia/Components/Typography/Titles";

export interface TransactionsListHeaderProps {
  /** Current search term. */
  search?: string;
  /** Called when the search term changes. The search field renders only when this is provided. */
  onSearchChange?: (search: string) => void;
}

/** The heading of a transactions list, with a wide search field beside it. Goes in `searchSlot`. */
export function TransactionsListHeader({ search = "", onSearchChange }: TransactionsListHeaderProps) {
  return (
    <Section>
      <div className="flex items-start justify-between gap-6">
        <div className="flex-1">
          <H2>Transactions</H2>
          <P className="text-gray-500 mt-1">View and manage transaction history across all API endpoints.</P>
        </div>

        {onSearchChange && (
          <div className="flex-1 max-w-md">
            <SearchInput
              label=""
              placeHolder="Search by endpoint, method, status..."
              setSearch={onSearchChange}
              search={search}
            />
          </div>
        )}
      </div>
    </Section>
  );
}
