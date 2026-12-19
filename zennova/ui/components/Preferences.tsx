'use client';
import { useState, useEffect, useContext, createContext, type ReactNode } from 'react';
const labels: Record<string, string> = {
  More: 'နောက်ထပ်', Workspace:'အလုပ်ခွင်', Management:'စီမံခန့်ခွဲမှု', Insights:'သုံးသပ်ချက်', System:'စနစ်',
  'QR Screen':'QR မျက်နှာပြင်', 'Leave Requests':'ခွင့်တောင်းခံမှုများ',  Dashboard: 'ခြုံငုံသုံးသပ်ချက်',
  Attendance: 'အလုပ်တက်ရောက်မှု',
  Employees: 'ဝန်ထမ်းများ',
  Leave: 'ခွင့်',
  Reports: 'အစီရင်ခံစာများ',
  Settings: 'ဆက်တင်များ',
  Home: 'ပင်မ',
  Present: 'အချိန်မီ',
  Late: 'နောက်ကျ',
  Absent: 'ပျက်ကွက်',
  Upcoming: 'လာမည်',
  'Not Checked In': 'အလုပ်မဝင်ရသေး',
  'On Leave': 'ခွင့်ယူထားသည်',
  Pending: 'စောင့်ဆိုင်းဆဲ',
  Approved: 'အတည်ပြုပြီး',
  Rejected: 'ပယ်ချပြီး',
  Cancelled: 'ပယ်ဖျက်ပြီး',
  'Sign out': 'ထွက်ရန်',
  'Change password': 'စကားဝှက်ပြောင်းရန်',
  'My attendance': 'ကျွန်ုပ်၏ အလုပ်တက်ရောက်မှု',
  'Leave requests': 'ခွင့်တောင်းခံမှုများ',
  'Sign in': 'ဝင်ရန်',
  Password: 'စကားဝှက်',
  Email: 'အီးမေးလ်',
  Date: 'ရက်စွဲ',
  Month: 'လ',
  Search: 'ရှာရန်',
  Department: 'ဌာန',
  Position: 'ရာထူး',
  Reason: 'အကြောင်းပြချက်',
  Cancel: 'ပယ်ဖျက်ရန်',
  Edit: 'ပြင်ရန်',
  Approve: 'အတည်ပြုရန်',
  Reject: 'ငြင်းပယ်ရန်',
  'Add employee': 'ဝန်ထမ်းထည့်ရန်',
  Table: 'ဇယား', Cards: 'ကတ်များ', All: 'အားလုံး', Remaining: 'ကျန်ရှိသည်',
  Used: 'သုံးပြီး', 'Leave balance': 'ခွင့်လက်ကျန်', Profile: 'ကိုယ်ရေးအကျဉ်း',
  Account: 'အကောင့်', Work: 'အလုပ်အကိုင်', 'Full name': 'အမည်အပြည့်အစုံ',
  'Temporary password': 'ယာယီစကားဝှက်', 'Joining date': 'အလုပ်စဝင်သည့်ရက်',
  'Last day': 'နောက်ဆုံးရက်', Role: 'အခန်းကဏ္ဍ', Shift: 'အလှည့်',
  'Active account': 'အသုံးပြုနေသော အကောင့်', 'Save changes': 'သိမ်းဆည်းရန်',
  'Create account': 'အကောင့်ဆောက်ရန်', Deactivate: 'ပိတ်ရန်',
  'Edit employee': 'ဝန်ထမ်းပြင်ရန်', 'New request': 'တောင်းခံမှုအသစ်',
  'My requests': 'ကျွန်ုပ်၏ တောင်းခံမှုများ', 'Start date': 'စတင်ရက်',
  'End date': 'ပြီးဆုံးရက်', Type: 'အမျိုးအစား', Duration: 'ကြာချိန်',
  'Send request': 'တောင်းခံရန်', Correct: 'ပြင်ဆင်ရန်',
  Projects: 'ပရောဂျက်များ', Tasks: 'လုပ်ငန်းတာဝန်များ', 'My tasks': 'ကျွန်ုပ်၏ တာဝန်များ',
  Timesheet: 'အချိန်စာရင်း', 'In Progress': 'လုပ်ဆောင်နေဆဲ', Done: 'ပြီးစီးပြီး',
  Active: 'အသုံးပြုနေဆဲ', Completed: 'ပြီးမြောက်ပြီး', Archived: 'သိမ်းဆည်းထားပြီး',
  'New project': 'ပရောဂျက်အသစ်', 'Edit project': 'ပရောဂျက်ပြင်ရန်',
  'Project name': 'ပရောဂျက်အမည်', Description: 'ဖော်ပြချက်', Status: 'အခြေအနေ',
  'Assign task': 'တာဝန်ချရန်', 'Edit task': 'တာဝန်ပြင်ရန်', 'Task name': 'တာဝန်အမည်',
  Project: 'ပရောဂျက်', Employee: 'ဝန်ထမ်း', Deadline: 'နောက်ဆုံးရက်',
  'Estimated hours': 'ခန့်မှန်းနာရီ', 'Log hours': 'နာရီမှတ်ရန်', Hours: 'နာရီ',
  Note: 'မှတ်ချက်', Delete: 'ဖျက်ရန်', Week: 'အပတ်', total: 'စုစုပေါင်း',
  'By project': 'ပရောဂျက်အလိုက်', 'By task': 'တာဝန်အလိုက်', 'By employee': 'ဝန်ထမ်းအလိုက်',
  'Export CSV': 'CSV ထုတ်ရန်', 'tasks done': 'တာဝန်ပြီးပြီး', logged: 'မှတ်ထားပြီး',
  'No projects yet.': 'ပရောဂျက် မရှိသေးပါ။', 'No tasks here.': 'တာဝန် မရှိပါ။',
  'No hours logged.': 'နာရီ မမှတ်ရသေးပါ။',
  'No hours logged in this period.': 'ဒီကာလမှာ နာရီ မမှတ်ရသေးပါ။',
  'Select project': 'ပရောဂျက် ရွေးပါ', 'Select employee': 'ဝန်ထမ်း ရွေးပါ',
  'Delete this task?': 'ဒီတာဝန်ကို ဖျက်မလား။',
  'Logging the same day again updates that day.': 'နေ့တူ ထပ်မှတ်ရင် အဲဒီနေ့ကို ပြင်ပေးပါမယ်။',
  'Projects, tasks and logged hours': 'ပရောဂျက်၊ တာဝန်နှင့် မှတ်ထားသော နာရီများ',
  'Assign tasks and track progress': 'တာဝန်ချပြီး တိုးတက်မှု ကြည့်ရန်',
  'Your assigned tasks': 'သင့်ကို ချထားသော တာဝန်များ',
  'Search name or department': 'အမည် သို့မဟုတ် ဌာန ရှာရန်',
};
const Context = createContext({
  dark: false,
  my: false,
  t: (s: string) => s,
  change: (key: string) => {
    void key;
  },
});
export const usePrefs = () => useContext(Context);
export function Preferences({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false),
    [my, setMy] = useState(false);
  useEffect(() => {
    setDark(localStorage.theme === 'dark');
    setMy(localStorage.language === 'my');
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.lang = my ? 'my' : 'en';
  }, [dark, my]);
  function change(key: string) {
    if (key === 'theme') {
      localStorage.theme = dark ? 'light' : 'dark';
      setDark(!dark);
    } else {
      localStorage.language = my ? 'en' : 'my';
      setMy(!my);
    }
  }
  return (
    <Context.Provider value={{ dark, my, change, t: (s) => (my ? (labels[s] ?? s) : s) }}>
      {children}
    </Context.Provider>
  );
}
export function Switches() {
  const { dark, my, change } = usePrefs();
  return (
    <div className="flex gap-3 text-sm font-semibold">
      <button className="min-h-11" onClick={() => change('theme')}>
        {dark ? 'Light' : 'Dark'}
      </button>
      <button className="min-h-11" onClick={() => change('lang')}>
        {my ? 'English' : 'မြန်မာ'}
      </button>
    </div>
  );
}
