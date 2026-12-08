import * as React from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  IconAlertCircle,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconCircleCheckFilled,
  IconCopy,
  IconDotsVertical,
  IconExternalLink,
  IconGripVertical,
  IconLayoutColumns,
  IconLoader,
  IconPlayerPlay,
  IconPlus,
} from "@tabler/icons-react";
import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type Row,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import { toast } from "sonner";

import { useIsMobile } from "@/hooks/use-mobile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  describeListenerTrigger,
  formatReceiptSummary,
  formatShortTime,
  formatTransactionDestination,
  formatTransactionStatus,
  formatTriggerType,
} from "@/lib/humanize";
import type {
  DiscoveredCatalog,
  EventListenerConfig,
  HttpDestination,
  RelayStatus,
  TransactionRecord,
} from "@/types/events";

function DragHandle({ id }: { id: string }) {
  const { attributes, listeners } = useSortable({ id });

  return (
    <Button
      {...attributes}
      {...listeners}
      variant="ghost"
      size="icon"
      className="text-muted-foreground size-7 hover:bg-transparent"
    >
      <IconGripVertical className="text-muted-foreground size-3" />
      <span className="sr-only">Drag to reorder</span>
    </Button>
  );
}

function TransactionDetailDrawer({ item }: { item: TransactionRecord }) {
  const isMobile = useIsMobile();
  const title = item.accessibleName || item.eventName;

  return (
    <Drawer direction={isMobile ? "bottom" : "right"}>
      <DrawerTrigger asChild>
        <Button variant="link" className="text-foreground w-fit px-0 text-left">
          {title}
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="gap-1">
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>
            {formatTriggerType(item.listenerType)} ·{" "}
            {formatShortTime(item.timestamp)}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 text-sm">
          <div className="grid grid-cols-2 gap-3 rounded-lg border p-3">
            <div>
              <div className="text-muted-foreground text-xs">Event Name</div>
              <div className="font-mono text-xs">{item.eventName}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">Status</div>
              <div className="font-medium">
                {formatTransactionStatus(item.status)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">Website</div>
              <div className="truncate text-xs">{item.origin || "Dashboard"}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">Page Area</div>
              <div className="truncate text-xs">{item.landmark || "—"}</div>
            </div>
          </div>

          {item.pageUrl && (
            <div className="flex flex-col gap-1">
              <Label className="text-muted-foreground text-xs">Page Link</Label>
              <div className="bg-muted/40 break-all rounded-md border px-3 py-2 text-xs">
                {item.pageUrl}
              </div>
            </div>
          )}

          <Separator />

          <div className="flex flex-col gap-2">
            <Label className="text-xs font-medium">Delivery Results</Label>
            {item.receipts && item.receipts.length > 0 ? (
              <div className="flex flex-col gap-2">
                {item.receipts.map((receipt, i) => (
                  <div
                    key={`${receipt.destinationId}-${i}`}
                    className="flex items-start justify-between gap-2 rounded-md border p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{receipt.destinationName}</div>
                      <div className="text-muted-foreground mt-0.5 break-words">
                        {formatReceiptSummary(receipt)}
                      </div>
                    </div>
                    <Badge
                      variant={
                        receipt.status === "delivered"
                          ? "outline"
                          : "destructive"
                      }
                    >
                      {receipt.status === "delivered" ? "Sent" : "Failed"}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted-foreground rounded-md border border-dashed p-3 text-xs">
                {item.errorMessage || "No delivery receipt recorded."}
              </div>
            )}
          </div>

          <Separator />

          <div className="flex flex-col gap-2">
            <Label className="text-xs font-medium">Extra Details Sent</Label>
            <pre className="bg-muted/40 max-h-48 overflow-auto rounded-md border p-3 font-mono text-xs">
              {JSON.stringify(item.payload || {}, null, 2)}
            </pre>
          </div>
        </div>
        <DrawerFooter>
          <Button
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(item, null, 2));
              toast.success("Copied event details");
            }}
          >
            <IconCopy className="size-4" />
            Copy Event Details
          </Button>
          <DrawerClose asChild>
            <Button>Close</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

const columns: ColumnDef<TransactionRecord>[] = [
  {
    id: "drag",
    header: () => null,
    cell: ({ row }) => <DragHandle id={row.original.id} />,
  },
  {
    id: "select",
    header: ({ table }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      </div>
    ),
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "eventName",
    header: "Event / Action",
    cell: ({ row }) => <TransactionDetailDrawer item={row.original} />,
    enableHiding: false,
  },
  {
    accessorKey: "listenerType",
    header: "Type",
    cell: ({ row }) => (
      <div className="w-32">
        <Badge variant="outline" className="text-muted-foreground px-1.5">
          {formatTriggerType(row.original.listenerType)}
        </Badge>
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const st = row.original.status;
      return (
        <Badge variant="outline" className="text-muted-foreground px-1.5">
          {st === "appended" ? (
            <IconCircleCheckFilled className="fill-green-500 dark:fill-green-400" />
          ) : st === "partial" ? (
            <IconLoader />
          ) : (
            <IconAlertCircle className="text-destructive" />
          )}
          {formatTransactionStatus(st)}
        </Badge>
      );
    },
  },
  {
    accessorKey: "updatedRange",
    header: "Destination",
    cell: ({ row }) => (
      <span className="text-muted-foreground block max-w-[260px] truncate text-sm">
        {formatTransactionDestination(row.original)}
      </span>
    ),
  },
  {
    accessorKey: "origin",
    header: "Website",
    cell: ({ row }) => (
      <span className="text-muted-foreground text-sm">
        {row.original.origin || "Dashboard"}
      </span>
    ),
  },
  {
    accessorKey: "timestamp",
    header: () => <div className="w-full text-right">Time</div>,
    cell: ({ row }) => (
      <div className="text-muted-foreground text-right text-sm">
        {formatShortTime(row.original.timestamp)}
      </div>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="data-[state=open]:bg-muted text-muted-foreground flex size-8"
            size="icon"
          >
            <IconDotsVertical />
            <span className="sr-only">Open menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem
            onClick={() => {
              navigator.clipboard.writeText(
                JSON.stringify(row.original.payload || {}, null, 2),
              );
              toast.success("Copied extra details");
            }}
          >
            Copy Extra Details
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(row.original, null, 2));
              toast.success("Copied full event");
            }}
          >
            Copy Full Event
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
];

function DraggableRow({ row }: { row: Row<TransactionRecord> }) {
  const { transform, transition, setNodeRef, isDragging } = useSortable({
    id: row.original.id,
  });

  return (
    <TableRow
      data-state={row.getIsSelected() && "selected"}
      data-dragging={isDragging}
      ref={setNodeRef}
      className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80"
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
      }}
    >
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id}>
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  );
}

export function DataTable({
  transactions,
  listeners,
  discovered,
  relay,
  httpDestinations,
  onNavigate,
  onOpenNewEvent,
  onToggleListener,
  onTestListener,
}: {
  transactions: TransactionRecord[];
  listeners: EventListenerConfig[];
  discovered: DiscoveredCatalog;
  relay: RelayStatus;
  httpDestinations: HttpDestination[];
  onNavigate: (url: string) => void;
  onOpenNewEvent: () => void;
  onToggleListener: (id: string, enabled: boolean) => void;
  onTestListener: (listener: EventListenerConfig) => void;
}) {
  const [activeTab, setActiveTab] = React.useState("events");
  const [data, setData] = React.useState<TransactionRecord[]>(transactions);
  const [rowSelection, setRowSelection] = React.useState({});
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  React.useEffect(() => {
    setData(transactions);
  }, [transactions]);

  const sortableId = React.useId();
  const sensors = useSensors(
    useSensor(MouseSensor, {}),
    useSensor(TouchSensor, {}),
    useSensor(KeyboardSensor, {}),
  );

  const dataIds = React.useMemo<UniqueIdentifier[]>(
    () => data.map(({ id }) => id),
    [data],
  );

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      pagination,
    },
    getRowId: (row) => row.id,
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (active && over && active.id !== over.id) {
      setData((current) => {
        const oldIndex = dataIds.indexOf(active.id);
        const newIndex = dataIds.indexOf(over.id);
        return arrayMove(current, oldIndex, newIndex);
      });
    }
  }

  const connectedDestinationsCount =
    (relay.connected ? 1 : 0) +
    httpDestinations.filter((d) => d.enabled).length;

  return (
    <Tabs
      value={activeTab}
      onValueChange={setActiveTab}
      className="w-full flex-col justify-start gap-6"
    >
      <div className="flex items-center justify-between px-4 lg:px-6">
        <Label htmlFor="view-selector" className="sr-only">
          View
        </Label>
        <Select value={activeTab} onValueChange={setActiveTab}>
          <SelectTrigger
            className="flex w-fit @4xl/main:hidden"
            size="sm"
            id="view-selector"
          >
            <SelectValue placeholder="Select a view" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="events">Recent Events</SelectItem>
            <SelectItem value="rules">Tracked Events</SelectItem>
            <SelectItem value="destinations">Destinations</SelectItem>
            <SelectItem value="sites">Connected Sites</SelectItem>
          </SelectContent>
        </Select>
        <TabsList className="**:data-[slot=badge]:bg-muted-foreground/30 hidden **:data-[slot=badge]:size-5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:px-1 @4xl/main:flex">
          <TabsTrigger value="events">Recent Events</TabsTrigger>
          <TabsTrigger value="rules">
            Tracked Events <Badge variant="secondary">{listeners.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="destinations">
            Destinations{" "}
            <Badge variant="secondary">{connectedDestinationsCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="sites">
            Connected Sites{" "}
            <Badge variant="secondary">
              {discovered.connectedDomains.length}
            </Badge>
          </TabsTrigger>
        </TabsList>
        <div className="flex items-center gap-2">
          {activeTab === "events" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <IconLayoutColumns />
                  <span className="hidden lg:inline">Customize Columns</span>
                  <span className="lg:hidden">Columns</span>
                  <IconChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {table
                  .getAllColumns()
                  .filter(
                    (column) =>
                      typeof column.accessorFn !== "undefined" &&
                      column.getCanHide(),
                  )
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) =>
                        column.toggleVisibility(!!value)
                      }
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="outline" size="sm" onClick={onOpenNewEvent}>
            <IconPlus />
            <span className="hidden lg:inline">Add Event</span>
          </Button>
        </div>
      </div>

      <TabsContent
        value="events"
        className="relative flex flex-col gap-4 overflow-auto px-4 lg:px-6"
      >
        <div className="overflow-hidden rounded-lg border">
          <DndContext
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={handleDragEnd}
            sensors={sensors}
            id={sortableId}
          >
            <Table>
              <TableHeader className="bg-muted sticky top-0 z-10">
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id} colSpan={header.colSpan}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody className="**:data-[slot=table-cell]:first:w-8">
                {table.getRowModel().rows?.length ? (
                  <SortableContext
                    items={dataIds}
                    strategy={verticalListSortingStrategy}
                  >
                    {table.getRowModel().rows.map((row) => (
                      <DraggableRow key={row.id} row={row} />
                    ))}
                  </SortableContext>
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-32 text-center"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="text-sm font-medium">
                          No website events recorded yet.
                        </span>
                        <span className="text-muted-foreground text-xs">
                          Follow Steps 1, 2, and 3 in the sidebar to connect
                          your website and start saving events.
                        </span>
                        <div className="mt-1 flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => onNavigate("/connect")}
                          >
                            Start Step 1: Connect Site
                          </Button>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </DndContext>
        </div>
        <div className="flex items-center justify-between px-4">
          <div className="text-muted-foreground hidden flex-1 text-sm lg:flex">
            {table.getFilteredSelectedRowModel().rows.length} of{" "}
            {table.getFilteredRowModel().rows.length} row(s) selected.
          </div>
          <div className="flex w-full items-center gap-8 lg:w-fit">
            <div className="hidden items-center gap-2 lg:flex">
              <Label htmlFor="rows-per-page" className="text-sm font-medium">
                Rows per page
              </Label>
              <Select
                value={`${table.getState().pagination.pageSize}`}
                onValueChange={(value) => {
                  table.setPageSize(Number(value));
                }}
              >
                <SelectTrigger size="sm" className="w-20" id="rows-per-page">
                  <SelectValue
                    placeholder={table.getState().pagination.pageSize}
                  />
                </SelectTrigger>
                <SelectContent side="top">
                  {[10, 20, 30, 40, 50].map((pageSize) => (
                    <SelectItem key={pageSize} value={`${pageSize}`}>
                      {pageSize}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex w-fit items-center justify-center text-sm font-medium">
              Page {table.getState().pagination.pageIndex + 1} of{" "}
              {Math.max(1, table.getPageCount())}
            </div>
            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              <Button
                variant="outline"
                className="hidden h-8 w-8 p-0 lg:flex"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
              >
                <span className="sr-only">Go to first page</span>
                <IconChevronsLeft />
              </Button>
              <Button
                variant="outline"
                className="size-8"
                size="icon"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <span className="sr-only">Go to previous page</span>
                <IconChevronLeft />
              </Button>
              <Button
                variant="outline"
                className="size-8"
                size="icon"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <span className="sr-only">Go to next page</span>
                <IconChevronRight />
              </Button>
              <Button
                variant="outline"
                className="hidden size-8 lg:flex"
                size="icon"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
              >
                <span className="sr-only">Go to last page</span>
                <IconChevronsRight />
              </Button>
            </div>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="rules" className="flex flex-col gap-4 px-4 lg:px-6">
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead>Event</TableHead>
                <TableHead>When It Runs</TableHead>
                <TableHead>On / Off</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listeners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    No tracked events configured yet.
                  </TableCell>
                </TableRow>
              ) : (
                listeners.map((listener) => (
                  <TableRow key={listener.id}>
                    <TableCell className="font-medium">
                      <div>{listener.name}</div>
                      <div className="text-muted-foreground font-mono text-xs">
                        {listener.eventName}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {describeListenerTrigger(listener)}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={listener.enabled}
                        onCheckedChange={(checked) =>
                          onToggleListener(listener.id, checked)
                        }
                        aria-label={`Toggle ${listener.name}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onTestListener(listener)}
                        >
                          <IconPlayerPlay className="size-3.5" />
                          Test
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onNavigate("/events")}
                        >
                          Manage
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </TabsContent>

      <TabsContent
        value="destinations"
        className="flex flex-col gap-4 px-4 lg:px-6"
      >
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead>Destination</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Manage</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">
                  {relay.connected
                    ? `${relay.spreadsheetTitle || "Google Sheet"} (${relay.sheetName})`
                    : "Google Sheets"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">Google Sheets</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {relay.connected ? (
                      <IconCircleCheckFilled className="fill-green-500 dark:fill-green-400" />
                    ) : (
                      <IconLoader />
                    )}
                    {relay.connected ? "Connected" : "Not connected"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {relay.connected && relay.spreadsheetUrl && (
                      <Button variant="ghost" size="sm" asChild>
                        <a
                          href={relay.spreadsheetUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open Sheet
                          <IconExternalLink className="size-3.5" />
                        </a>
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate("/destination")}
                    >
                      {relay.connected ? "Edit" : "Connect"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              {httpDestinations.map((dest) => (
                <TableRow key={dest.id}>
                  <TableCell className="font-medium">
                    <div>{dest.name}</div>
                    <div className="text-muted-foreground max-w-md truncate font-mono text-xs">
                      {dest.url}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">Webhook (HTTP POST)</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {dest.enabled ? (
                        <IconCircleCheckFilled className="fill-green-500 dark:fill-green-400" />
                      ) : (
                        <IconLoader />
                      )}
                      {dest.enabled ? "Active" : "Paused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate("/destination")}
                    >
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </TabsContent>

      <TabsContent value="sites" className="flex flex-col gap-4 px-4 lg:px-6">
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead>Website Domain</TableHead>
                <TableHead>Events Sent</TableHead>
                <TableHead className="text-right">Last Seen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {discovered.connectedDomains.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="text-muted-foreground text-sm">
                        No website has sent an event yet.
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onNavigate("/connect")}
                      >
                        Go to Step 1: Connect Site
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                discovered.connectedDomains.map((dom) => (
                  <TableRow key={dom.domain}>
                    <TableCell className="font-medium">{dom.domain}</TableCell>
                    <TableCell>{dom.count}</TableCell>
                    <TableCell className="text-muted-foreground text-right text-sm">
                      {formatShortTime(dom.lastSeen)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </TabsContent>
    </Tabs>
  );
}
