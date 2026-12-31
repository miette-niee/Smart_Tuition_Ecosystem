import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  Ban,
  BellOff,
  BellRing,
  BookOpen,
  Bot,
  Braces,
  Bug,
  Bus,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronRight,
  ChevronUp,
  CircleStop,
  ClipboardCheck,
  ClipboardList,
  Columns3,
  Compass,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Flag,
  GraduationCap,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  List,
  ListChecks,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  MinusCircle,
  Pencil,
  Pin,
  PinOff,
  Play,
  PlayCircle,
  Plus,
  Receipt,
  RefreshCw,
  Repeat,
  RotateCcw,
  Route,
  Send,
  Settings,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  SquareTerminal,
  Trash2,
  TrendingUp,
  Undo2,
  Unlock,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { RepeatLoop } from "@/components/layout/RepeatLoop";

export type IconMotion =
  | "strike"
  | "tiles"
  | "turn"
  | "tick"
  | "check"
  | "swipe"
  | "stamp"
  | "pop"
  | "hover"
  | "toss"
  | "cross"
  | "loop"
  | "drive"
  | "print"
  | "draw"
  | "open"
  | "hop"
  | "scribble"
  | "spin"
  | "needle"
  | "wave"
  | "drop"
  | "caret"
  | "crawl"
  | "bulge"
  | "exit"
  | "approve"
  | "approve-user"
  | "close"
  | "cancel"
  | "lid"
  | "columns"
  | "send"
  | "undo"
  | "rewind"
  | "refresh"
  | "repeat"
  | "nudge-left"
  | "nudge-right"
  | "nudge-up"
  | "nudge-down"
  | "swap"
  | "download"
  | "upload"
  | "blink"
  | "peek"
  | "read"
  | "wonder"
  | "turn-key"
  | "list"
  | "locate"
  | "enter"
  | "chat"
  | "play"
  | "skip"
  | "stop"
  | "slide"
  | "twinkle"
  | "unlock"
  | "enlist"
  | "press"
  | "unpin"
  | "ban"
  | "ring"
  | "add-date"
  | "shout"
  | "route"
  | "archive"
  | "minus"
  | "braces"
  | "twist";

const MOTION_BY_ICON = new Map<LucideIcon, IconMotion>([
  [LayoutDashboard, "tiles"],
  [LayoutGrid, "tiles"],
  [CalendarDays, "turn"],
  [CalendarClock, "tick"],
  [CreditCard, "swipe"],
  [FileCheck2, "stamp"],
  [ClipboardCheck, "check"],
  [ClipboardList, "stamp"],
  [ListChecks, "stamp"],
  [MessageSquare, "pop"],
  [Bot, "hover"],
  [GraduationCap, "toss"],
  [Shuffle, "cross"],
  [RepeatLoop, "loop"],
  [Bus, "drive"],
  [Receipt, "print"],
  [TrendingUp, "draw"],
  [BookOpen, "open"],
  [Users, "hop"],
  [Pencil, "scribble"],
  [Settings, "spin"],
  [Compass, "needle"],
  [Flag, "wave"],
  [MapPin, "drop"],
  [SquareTerminal, "caret"],
  [Bug, "crawl"],
  [Wallet, "bulge"],
  [LogOut, "exit"],
  [Plus, "twist"],
  [Check, "approve"],
  [UserCheck, "approve-user"],
  [X, "close"],
  [XCircle, "cancel"],
  [Trash2, "lid"],
  [Columns3, "columns"],
  [Send, "send"],
  [Undo2, "undo"],
  [RotateCcw, "rewind"],
  [RefreshCw, "refresh"],
  [Repeat, "repeat"],
  [ArrowLeft, "nudge-left"],
  [ArrowRight, "nudge-right"],
  [ChevronRight, "nudge-right"],
  [ArrowUp, "nudge-up"],
  [ChevronUp, "nudge-up"],
  [ArrowDown, "nudge-down"],
  [ArrowRightLeft, "swap"],
  [Download, "download"],
  [Upload, "upload"],
  [Eye, "blink"],
  [EyeOff, "peek"],
  [FileText, "read"],
  [HelpCircle, "wonder"],
  [KeyRound, "turn-key"],
  [List, "list"],
  [LocateFixed, "locate"],
  [LogIn, "enter"],
  [MessageCircle, "pop"],
  [MessagesSquare, "chat"],
  [Play, "play"],
  [PlayCircle, "play"],
  [SkipForward, "skip"],
  [CircleStop, "stop"],
  [SlidersHorizontal, "slide"],
  [Sparkles, "twinkle"],
  [Unlock, "unlock"],
  [UserPlus, "enlist"],
  [Pin, "press"],
  [PinOff, "unpin"],
  [Ban, "ban"],
  [BellOff, "ring"],
  [BellRing, "ring"],
  [CalendarPlus, "add-date"],
  [Megaphone, "shout"],
  [Route, "route"],
  [Archive, "archive"],
  [MinusCircle, "minus"],
  [Braces, "braces"],
]);

export function iconMotion(icon: LucideIcon): IconMotion | undefined {
  return MOTION_BY_ICON.get(icon);
}
