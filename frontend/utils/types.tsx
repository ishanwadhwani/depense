export type UserLite = {
  id?: string;
  name?: string;
  email?: string;
  userId?: string;
};

export type PublicUser = { id: string; name: string; email: string };

export type GroupRef = { id: string; name?: string } | null;

export type ExpenseShare = {
  id: string;
  userId: string;
  amount: number;
  user?: { id?: string; name?: string; email?: string } | null;
};

export type Expense = {
  id: string;
  description: string;
  amount: number;
  createdAt: string;
  groupId?: string | null;
  group?: GroupRef;
  paidById?: string;
  createdById?: string | null;
  paidBy?: UserLite | null;
  expenseShare?: ExpenseShare[];
  isPayment?: boolean;
};

export type Member = {
  id: string;
  userId: string;
  user?: { id?: string; name?: string; email?: string };
};

export type Group = {
  id: string;
  name: string;
  members?: Member[];
};

export type GroupDetail = Group & {
  members: Member[];
  expenses: Expense[];
};

/** One row of GET /groups */
export type GroupSummary = Group & {
  members: Member[];
  /** Rupees. Positive: you get money back. Negative: you owe. */
  myBalance: number;
  lastActivityAt: string | null;
};

export type MemberFromApi = Member;

export type User = { id: string; name?: string; email?: string } | null;

export type AuthContextType = {
  user: User;
  isLoggedIn: boolean;
  isReady: boolean;
  /** Call after a successful /auth/login or /auth/signup (cookie already set). */
  login: (user?: User) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
};

export type Balance = { userId: string; name?: string | null; balance: number };

export type Settlement = {
  fromId: string;
  fromName?: string | null;
  toId: string;
  toName?: string | null;
  amount: number;
};

export type SettlementsResponse = {
  balances: Balance[];
  settlementsRaw: Settlement[];
  settlementsSimplified: Settlement[];
};

export type Net = {
  type: "owed" | "owes" | "balanced";
  amount: number;
};

export type ProfileStat = {
  groupsCount: number;
  totalPaid: number;
  totalReceivable: number;
  totalOwes: number;
  net: Net;
};

export type MemberField = {
  userId: string;
  name: string;
  email?: string;
};

export type FormValuesCreateGroup = {
  name: string;
  members: MemberField[];
};

export type GroupInvite = {
  token: string;
  expiresAt: string;
  createdAt: string;
};

export type InvitePreview = {
  group: { name: string; memberCount: number };
  expiresAt: string;
  full: boolean;
};

export type JoinResult = {
  groupId: string;
  joined: boolean;
};
