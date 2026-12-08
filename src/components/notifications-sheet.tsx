import { IconBell, IconCheck, IconTrash } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatSheetsReceipt, formatShortTime } from "@/lib/humanize";
import type { NotificationItem } from "@/types/events";

export function NotificationsSheet({
  open,
  onOpenChange,
  notifications,
  onMarkAllRead,
  onClearAll,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
}) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <IconBell className="size-4" />
            Notifications
            {unreadCount > 0 && (
              <Badge variant="secondary">{unreadCount} new</Badge>
            )}
          </SheetTitle>
          <SheetDescription>
            Live alerts when important website events arrive or a delivery fails.
          </SheetDescription>
        </SheetHeader>

        <div className="flex items-center justify-end gap-2 px-4">
          <Button
            variant="outline"
            size="sm"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
          >
            <IconCheck className="size-4" />
            Mark all read
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onClearAll}
            disabled={notifications.length === 0}
          >
            <IconTrash className="size-4" />
            Clear all
          </Button>
        </div>

        <ScrollArea className="flex-1 px-4 pb-4">
          {notifications.length === 0 ? (
            <div className="text-muted-foreground flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center text-sm">
              <IconBell className="mb-2 size-6 opacity-50" />
              <p className="font-medium">No notifications yet</p>
              <p className="mt-1 max-w-xs text-xs">
                When tracked events fire or a delivery needs attention, alerts will appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3 text-sm ${
                    item.read ? "opacity-75" : "border-primary/40 bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium">{item.title}</span>
                    <Badge
                      variant={
                        item.severity === "error" ? "destructive" : "outline"
                      }
                    >
                      {item.severity === "error" ? "Failed" : "Event"}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {item.message}
                  </p>
                  <div className="text-muted-foreground mt-2 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate">
                      {item.destinationSummary
                        ? formatSheetsReceipt(item.destinationSummary)
                        : item.eventName}
                    </span>
                    <span className="shrink-0">
                      {formatShortTime(item.timestamp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
