import BankAccount from '../models/BankAccount';
import Transaction from '../models/Transaction';
import Setting from '../models/Setting';

// Balance = opening balance + inflows - outflows. Always computed from transactions.
export const accountsWithBalance = async () => {
  const accounts = await BankAccount.find().sort({ createdAt: 1 }).lean();
  const sums = await Transaction.aggregate([
    { $group: { _id: { account: '$account', type: '$type' }, total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);
  return accounts.map(a => {
    let inflow = 0;
    let outflow = 0;
    let count = 0;
    sums.forEach(s => {
      if (String(s._id.account) === String(a._id)) {
        if (s._id.type === 'inflow') inflow = s.total;
        else outflow = s.total;
        count += s.count;
      }
    });
    return { ...a, inflow, outflow, transactionCount: count, balance: (a.openingBalance || 0) + inflow - outflow };
  });
};

export const totalCash = accounts =>
  accounts.filter(a => a.status !== 'closed').reduce((s, a) => s + a.balance, 0);

export const getSettings = async () => {
  const s = await Setting.findOneAndUpdate(
    { key: 'treasury' },
    { $setOnInsert: { key: 'treasury' } },
    { upsert: true, new: true }
  ).lean();
  return s;
};
