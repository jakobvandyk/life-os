import { isOwner } from "@/lib/owner";
import { createClient } from "@/lib/supabase-server";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isOwner(user.id)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = user.id;

  // Parse days param (default 14, max 9999 for full backup)
  const daysParam = request.nextUrl.searchParams.get("days");
  const days = Math.min(Math.max(parseInt(daysParam || "14", 10) || 14, 1), 9999);

  const to = new Date().toISOString().split("T")[0];
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - days);
  const from = fromDate.toISOString().split("T")[0];

  // Fetch date-filtered tables in parallel
  const [
    { data: checkins },
    { data: sessions },
    { data: journalEntries },
    { data: habitLogs },
    { data: tasks },
    { data: weeklyReviews },
    { data: habits },
    { data: goals },
    { data: nutrition },
    { data: financeAccounts },
    { data: financeIncome },
    { data: financeExpenses },
    { data: financeLiabilities },
    { data: financeTransactions },
    { data: financeTaxFlags },
    { data: calendarEvents },
    { data: kbNotes },
    { data: kbTags },
    { data: kbNoteTags },
    { data: chatSessions },
  ] = await Promise.all([
    supabase
      .from("workout_checkins")
      .select("*")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to),
    supabase
      .from("workout_sessions")
      .select("*")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to),
    supabase
      .from("journal_entries")
      .select("*")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to),
    supabase
      .from("habit_logs")
      .select("*")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("weekly_reviews")
      .select("*")
      .eq("user_id", userId)
      .gte("week_start_date", from)
      .lte("week_start_date", to),
    supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .eq("active", true),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active"),
    supabase
      .from("nutrition_daily")
      .select("*")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to),
    supabase
      .from("finance_accounts")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("finance_income")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("finance_expenses")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("finance_liabilities")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("finance_transactions")
      .select("*")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to),
    supabase
      .from("finance_tax_flags")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", from),
    supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .gte("start_date", from),
    supabase
      .from("kb_notes")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("kb_tags")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("kb_note_tags")
      .select("*"),
    supabase
      .from("chat_sessions")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", from),
  ]);

  // Fetch workout exercises by session IDs
  const sessionIds = (sessions || []).map((s) => s.id);
  let exercises: Record<string, unknown>[] = [];
  if (sessionIds.length > 0) {
    const { data: exerciseData } = await supabase
      .from("workout_exercises")
      .select("*")
      .in("session_id", sessionIds);
    exercises = exerciseData || [];
  }

  // Fetch key_results by active goal IDs
  const goalIds = (goals || []).map((g) => g.id);
  let keyResults: Record<string, unknown>[] = [];
  if (goalIds.length > 0) {
    const { data: krData } = await supabase
      .from("key_results")
      .select("*")
      .in("goal_id", goalIds);
    keyResults = krData || [];
  }

  // Fetch chat messages by session IDs
  const chatSessionIds = (chatSessions || []).map((s) => s.id);
  let chatMessages: Record<string, unknown>[] = [];
  if (chatSessionIds.length > 0) {
    const { data: msgData } = await supabase
      .from("chat_messages")
      .select("*")
      .in("session_id", chatSessionIds);
    chatMessages = msgData || [];
  }

  // Strip user_id from all records
  const strip = <T extends Record<string, unknown>>(records: T[]) =>
    records.map(({ user_id: _uid, ...rest }) => rest);

  const payload = {
    exported_at: new Date().toISOString(),
    period: { from, to, days },
    checkins: strip(checkins || []),
    workout_sessions: strip(sessions || []),
    workout_exercises: strip(exercises),
    journal_entries: strip(journalEntries || []),
    habit_logs: strip(habitLogs || []),
    habits: strip(habits || []),
    goals: strip(goals || []),
    key_results: strip(keyResults),
    nutrition: strip(nutrition || []),
    tasks: strip(tasks || []),
    weekly_reviews: strip(weeklyReviews || []),
    finance_accounts: strip(financeAccounts || []),
    finance_income: strip(financeIncome || []),
    finance_expenses: strip(financeExpenses || []),
    finance_liabilities: strip(financeLiabilities || []),
    finance_transactions: strip(financeTransactions || []),
    finance_tax_flags: strip(financeTaxFlags || []),
    calendar_events: strip(calendarEvents || []),
    kb_notes: strip(kbNotes || []),
    kb_tags: strip(kbTags || []),
    kb_note_tags: kbNoteTags || [],
    chat_sessions: strip(chatSessions || []),
    chat_messages: strip(chatMessages || []),
  };

  const filename = `life-os-export-${to}.json`;

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
