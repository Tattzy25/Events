import * as React from "react";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  IconActivity,
  IconBell,
  IconBolt,
  IconBook,
  IconCode,
  IconDashboard,
  IconHelp,
  IconPlugConnected,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";

export function SiteHeader({
  title,
  searchOpen,
  onSearchOpenChange,
  onNavigate,
  onOpenNotifications,
}: {
  title: string;
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean) => void;
  onNavigate: (url: string) => void;
  onOpenNotifications: () => void;
}) {
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onSearchOpenChange(!searchOpen);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [searchOpen, onSearchOpenChange]);

  const go = (url: string) => {
    onNavigate(url);
    onSearchOpenChange(false);
  };

  return (
    <>
      <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
        <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mx-2 data-[orientation=vertical]:h-4"
          />
          <h1 className="text-base font-medium">{title}</h1>
          <div className="mx-auto flex max-w-md flex-1 items-center justify-center py-[3px]">
            <InputGroup
              className="min-h-[35px] cursor-pointer"
              onClick={() => onSearchOpenChange(true)}
            >
              <InputGroupAddon align="inline-start">
                <IconSearch className="size-4" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Search pages or steps..."
                readOnly
                className="cursor-pointer"
              />
              <InputGroupAddon align="inline-end">
                <Kbd>⌘</Kbd>
                <Kbd>K</Kbd>
              </InputGroupAddon>
            </InputGroup>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ModeToggle />
          </div>
        </div>
      </header>

      <CommandDialog open={searchOpen} onOpenChange={onSearchOpenChange}>
        <CommandInput placeholder="Jump to a step or page..." />
        <CommandList>
          <CommandEmpty>No pages found.</CommandEmpty>
          <CommandGroup heading="Setup Steps">
            <CommandItem onSelect={() => go("/connect")}>
              <IconCode className="size-4" />
              <span>Step 1: Connect Your Website</span>
              <CommandShortcut>1</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => go("/destination")}>
              <IconPlugConnected className="size-4" />
              <span>Step 2: Destinations & Columns</span>
              <CommandShortcut>2</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => go("/events")}>
              <IconBolt className="size-4" />
              <span>Step 3: Track Events</span>
              <CommandShortcut>3</CommandShortcut>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Workspace">
            <CommandItem onSelect={() => go("/dashboard")}>
              <IconDashboard className="size-4" />
              <span>Dashboard</span>
            </CommandItem>
            <CommandItem onSelect={() => go("/activity")}>
              <IconActivity className="size-4" />
              <span>Live Activity</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                onSearchOpenChange(false);
                onOpenNotifications();
              }}
            >
              <IconBell className="size-4" />
              <span>Notifications</span>
            </CommandItem>
            <CommandItem onSelect={() => go("/how-it-works")}>
              <IconBook className="size-4" />
              <span>How It Works</span>
            </CommandItem>
            <CommandItem onSelect={() => go("/help")}>
              <IconHelp className="size-4" />
              <span>Help</span>
            </CommandItem>
            <CommandItem onSelect={() => go("/settings")}>
              <IconSettings className="size-4" />
              <span>Settings</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
