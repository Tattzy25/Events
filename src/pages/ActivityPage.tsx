import * as React from "react";
import {
  IconAlertCircle,
  IconChevronDown,
  IconChevronUp,
  IconCircleCheckFilled,
  IconLoader,
  IconRefresh,
  IconSend,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatHumanError,
  formatReceiptSummary,
  formatShortTime,
  formatTransactionDestination,
  formatTransactionStatus,
  formatTriggerType,
} from "@/lib/humanize";
import type { DestinationReceipt, TransactionRecord } from "@/types/events";

export function ActivityPage({
  transactions,
  onRefresh,
  onClearTransactions,
}: {
  transactions: TransactionRecord[];
  onRefresh: () => Promise<void>;
  onClearTransactions: () => Promise<void>;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  // Manual test event form
  const [testEventName, setTestEventName] = React.useState("checkout_clicked");
  const [testButtonLabel, setTestButtonLabel] = React.useState("Buy Now");
  const [testExtraKey, setTestExtraKey] = React.useState("price");
  const [testExtraVal, setTestExtraVal] = React.useState("49.00");
  const [sendingTest, setSendingTest] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (statusFilter !== "all" && tx.status !== statusFilter) return false;
      if (!q) return true;
      return (
        tx.eventName.toLowerCase().includes(q) ||
        tx.accessibleName.toLowerCase().includes(q) ||
        tx.origin.toLowerCase().includes(q) ||
        tx.pageUrl.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, statusFilter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    try {
      const payload: Record<string, string> = { source: "activity_test" };
      if (testExtraKey.trim()) {
        payload[testExtraKey.trim()] = testExtraVal.trim();
      }
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_name: testEventName.trim() || "test_event",
          listener_type: "click",
          page_url: window.location.origin + "/test",
          page_title: "Live Activity Test",
          accessible_name: testButtonLabel.trim() || testEventName.trim(),
          aria_role: "button",
          landmark: "Live Activity",
          payload,
        }),
      });
      const data = await res.json();
      await onRefresh();
      const receipts: DestinationReceipt[] = Array.isArray(data.receipts)
        ? data.receipts
        : [];
      if (res.ok && data.ok) {
        const msg =
          receipts.length > 0
            ? receipts.map(formatReceiptSummary).join(" · ")
            : "Test event saved.";
        toast.success(msg);
      } else {
        toast.error(formatHumanError(data.error || "Test event failed."));
      }
    } catch (err) {
      toast.error(formatHumanError(err));
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Live Activity
          </h2>
          <p className="text-muted-foreground text-sm">
            Every event arriving from your websites, with exact delivery results
            for Google Sheets and webhooks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            <IconRefresh
              className={`size-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={transactions.length === 0}
            onClick={() => setClearConfirmOpen(true)}
          >
            <IconTrash className="size-4" />
            Clear Log
          </Button>
        </div>
      </div>

      {/* MANUAL TEST EVENT SENDER */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Send a Test Event</CardTitle>
          <CardDescription>
            Send one live test event right now to verify your connected Google
            Sheet and webhooks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => void handleSendTest(e)}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="act-ev-name" className="text-xs">
                Event Name
              </Label>
              <Input
                id="act-ev-name"
                value={testEventName}
                onChange={(e) => setTestEventName(e.target.value)}
                placeholder="checkout_clicked"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="act-btn-label" className="text-xs">
                Button Text
              </Label>
              <Input
                id="act-btn-label"
                value={testButtonLabel}
                onChange={(e) => setTestButtonLabel(e.target.value)}
                placeholder="Buy Now"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="act-extra-k" className="text-xs">
                Extra Field Name
              </Label>
              <Input
                id="act-extra-k"
                value={testExtraKey}
                onChange={(e) => setTestExtraKey(e.target.value)}
                placeholder="price"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="act-extra-v" className="text-xs">
                Extra Field Value
              </Label>
              <Input
                id="act-extra-v"
                value={testExtraVal}
                onChange={(e) => setTestExtraVal(e.target.value)}
                placeholder="49.00"
              />
            </div>
            <Button type="submit" disabled={sendingTest}>
              <IconSend className="size-4" />
              {sendingTest ? "Sending..." : "Send Test"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* FILTER & LOG TABLE */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                Event Log ({filtered.length})
              </CardTitle>
              <CardDescription>
                Click any row to inspect extra details and delivery results.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search event, button, or website..."
                className="h-9 w-56"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="appended">Saved</SelectItem>
                  <SelectItem value="partial">Partially Sent</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Event / Button</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead className="text-right">Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      {transactions.length === 0
                        ? "No events recorded yet. Use Send Test above or click a button on your connected website."
                        : "No events match your filter."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((tx) => {
                    const isOpen = expandedId === tx.id;
                    return (
                      <React.Fragment key={tx.id}>
                        <TableRow
                          className="cursor-pointer"
                          onClick={() =>
                            setExpandedId(isOpen ? null : tx.id)
                          }
                        >
                          <TableCell>
                            {isOpen ? (
                              <IconChevronUp className="text-muted-foreground size-4" />
                            ) : (
                              <IconChevronDown className="text-muted-foreground size-4" />
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {tx.accessibleName || tx.eventName}
                            </div>
                            <div className="text-muted-foreground font-mono text-xs">
                              {tx.eventName}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {formatTriggerType(tx.listenerType)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {tx.status === "appended" ? (
                                <IconCircleCheckFilled className="size-3.5 fill-green-500 dark:fill-green-400" />
                              ) : tx.status === "partial" ? (
                                <IconLoader className="size-3.5" />
                              ) : (
                                <IconAlertCircle className="text-destructive size-3.5" />
                              )}
                              {formatTransactionStatus(tx.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground max-w-xs truncate text-sm">
                            {formatTransactionDestination(tx)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-right text-sm">
                            {formatShortTime(tx.timestamp)}
                          </TableCell>
                        </TableRow>

                        {isOpen && (
                          <TableRow className="bg-muted/20 hover:bg-muted/20">
                            <TableCell colSpan={6} className="p-4">
                              <div className="grid gap-4 md:grid-cols-2">
                                <div className="flex flex-col gap-2">
                                  <div className="text-xs font-semibold">
                                    Delivery Receipts
                                  </div>
                                  {tx.receipts && tx.receipts.length > 0 ? (
                                    tx.receipts.map((r, i) => (
                                      <div
                                        key={`${r.destinationId}-${i}`}
                                        className="rounded-md border p-2.5 text-xs"
                                      >
                                        <div className="font-medium">
                                          {r.destinationName}
                                        </div>
                                        <div className="text-muted-foreground mt-0.5 break-words">
                                          {formatReceiptSummary(r)}
                                        </div>
                                      </div>
                                    ))
                                  ) : (
                                    <div className="text-destructive rounded-md border p-2.5 text-xs">
                                      {formatHumanError(
                                        tx.errorMessage || "Not delivered.",
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className="flex flex-col gap-2">
                                  <div className="text-xs font-semibold">
                                    Extra Details
                                  </div>
                                  <pre className="bg-background max-h-40 overflow-auto rounded-md border p-2.5 font-mono text-xs">
                                    {JSON.stringify(tx.payload || {}, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={clearConfirmOpen} onOpenChange={setClearConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear the activity log?</AlertDialogTitle>
            <AlertDialogDescription>
              This clears the log shown inside RowHook. Rows already saved in
              your Google Sheet are never touched.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setClearConfirmOpen(false);
                void onClearTransactions();
              }}
            >
              Clear Log
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
