const meetingCalendars = {
  WORK: { label: "\u0420\u0430\u0431\u043E\u0442\u0430", color: "#e69a52" },
  BEAUTY_IDEA: { label: "\u0411\u044C\u044E\u0442\u0438 \u0438\u0434\u0435\u044F", color: "#e89aae" },
  PERSONAL: { label: "\u041B\u0438\u0447\u043D\u043E\u0435", color: "#7fa7d8" },
  OTHER: { label: "\u0414\u0440\u0443\u0433\u043E\u0435", color: "#a69bc5" }
};
const meetingCalendar = (value) => meetingCalendars[value || "WORK"] || meetingCalendars.WORK;
const meetingResponse = (response) => ({ ACCEPTED: "\u0423\u0447\u0430\u0441\u0442\u0432\u0443\u0435\u0442", DECLINED: "\u041D\u0435 \u0441\u043C\u043E\u0436\u0435\u0442", PENDING: "\u0416\u0434\u0451\u043C \u043E\u0442\u0432\u0435\u0442\u0430" })[response || "PENDING"] || "\u0416\u0434\u0451\u043C \u043E\u0442\u0432\u0435\u0442\u0430";
const calendarDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
function meetingMonthDays(month) {
  if (!/^\d{4}-\d{2}$/.test(month)) return [];
  const [year, m] = month.split("-").map(Number), first = new Date(year, m - 1, 1), start = new Date(year, m - 1, 1 - (first.getDay() + 6) % 7);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

export { meetingResponse as a, meetingCalendar as b, calendarDay as c, meetingMonthDays as d, meetingCalendars as m };
//# sourceMappingURL=crm-meetings.mjs.map
