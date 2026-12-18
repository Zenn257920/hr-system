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
