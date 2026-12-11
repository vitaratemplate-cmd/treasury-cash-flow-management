import { buildForecast } from './forecast';
import { scanAnomalies } from './anomalies';
import { money, niceDate } from '../../utils/dates';

const describe = week => {
  const top = week.events.filter(e => e.type === 'outflow').slice(0, 3);
  if (!top.length) return 'driven by regular day-to-day spending.';
  return `driven by ${top.map(e => `${e.label} (${money(e.amount)})`).join(', ')}.`;
};

export const buildAlerts = async (preForecast = null) => {
  const forecast = preForecast || (await buildForecast());
  const { weeks, threshold, startBalance } = forecast;
  const alerts = [];

  if (startBalance < 0) {
    alerts.push({ id: 'negative-now', level: 'critical', title: 'Negative cash position', message: `Total cash is ${money(startBalance)} right now.`, weekStart: null });
  }

  const expectedBreach = weeks.find(w => w.closing < threshold);
  if (expectedBreach) {
    const lowest = weeks.reduce((m, w) => (w.closing < m.closing ? w : m), weeks[0]);
    alerts.push({
      id: 'shortage-expected',
      level: 'critical',
      title: `Cash drops below ${money(threshold)} in the week of ${niceDate(expectedBreach.start)}`,
      message: `Projected balance ${money(expectedBreach.closing)}, ${describe(expectedBreach)} Lowest point is ${money(lowest.closing)} (week of ${niceDate(lowest.start)}). Arrange funds or defer payments.`,
      weekStart: expectedBreach.start,
      amount: expectedBreach.closing
    });
  } else {
    const riskWeek = weeks.find(w => w.low < threshold);
    if (riskWeek) {
      alerts.push({
        id: 'shortage-risk',
        level: 'warning',
        title: `Possible dip below ${money(threshold)} around ${niceDate(riskWeek.start)}`,
        message: `Expected balance stays at ${money(riskWeek.closing)}, but the low-case estimate is ${money(riskWeek.low)}. ${describe(riskWeek)}`,
        weekStart: riskWeek.start,
        amount: riskWeek.low
      });
    }
  }

  const anomalies = await scanAnomalies();
  const open = anomalies.filter(a => a.kind === 'payment');
  if (open.length) {
    alerts.push({
      id: 'anomalies-open',
      level: 'warning',
      title: `${open.length} payment${open.length > 1 ? 's' : ''} need a second look`,
      message: open.slice(0, 3).map(a => `${a.payee}: ${a.flags[0].message}`).join(' '),
      weekStart: null
    });
  }

  if (!alerts.length) {
    alerts.push({ id: 'all-clear', level: 'info', title: 'Cash looks healthy for the next 13 weeks', message: `The projected balance stays above ${money(threshold)}.`, weekStart: null });
  }
  return { alerts, forecast, anomalies };
};
