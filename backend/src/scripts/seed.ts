import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User';
import BankAccount from '../models/BankAccount';
import Category from '../models/Category';
import Transaction from '../models/Transaction';
import ForecastItem from '../models/ForecastItem';
import Payment from '../models/Payment';
import CategoryRule from '../models/CategoryRule';
import Setting from '../models/Setting';
import { bag } from '../utils/http';

// Additive/upsert only. Never deleteMany()/deleteOne()/remove().
// Demo users: one per role, upserted with findOneAndUpdate({ <real role field>, isDemo: true }, { $set }, { upsert: true }).
// Keep demo users in an array named like `demoUsers` with literal role / email / demoPassword strings.
const demoUsers = [
  { name: 'Aarav Mehta', role: 'admin', email: 'admin@reservoir.demo', demoPassword: 'Admin@12345' },
  { name: 'Diya Kapoor', role: 'treasurer', email: 'treasurer@reservoir.demo', demoPassword: 'Treasurer@12345' },
  { name: 'Kabir Rao', role: 'viewer', email: 'viewer@reservoir.demo', demoPassword: 'Viewer@12345' }
];

const categoryList = [
  { name: 'Sales', type: 'inflow', color: '#1F9D6B' },
  { name: 'Interest Income', type: 'inflow', color: '#3FB68B' },
  { name: 'Other Income', type: 'inflow', color: '#7BD3B0' },
  { name: 'Salary', type: 'outflow', color: '#0E3B3A' },
  { name: 'Rent', type: 'outflow', color: '#2F6F6B' },
  { name: 'Vendor', type: 'outflow', color: '#E0553F' },
  { name: 'Tax', type: 'outflow', color: '#B5402E' },
  { name: 'Utilities', type: 'outflow', color: '#D98A12' },
  { name: 'Software', type: 'outflow', color: '#7A5BD0' },
  { name: 'Travel & Meals', type: 'outflow', color: '#C77A9B' },
  { name: 'Other', type: 'outflow', color: '#8A9694' }
];

const accountList = [
  { name: 'Operating Account', bankName: 'HDFC Bank', accountNumber: 'XXXX 4821', type: 'current', openingBalance: 3000000, color: '#175B58' },
  { name: 'Collections Account', bankName: 'Axis Bank', accountNumber: 'XXXX 7704', type: 'current', openingBalance: 0, color: '#1F9D6B' },
  { name: 'Reserve Savings', bankName: 'Kotak Mahindra Bank', accountNumber: 'XXXX 9052', type: 'savings', openingBalance: 800000, color: '#7A5BD0' },
  { name: 'Petty Cash Wallet', bankName: 'Paytm Payments Bank', accountNumber: 'XXXX 3318', type: 'wallet', openingBalance: 200000, color: '#D98A12' }
];

// Small deterministic random generator so reruns create the same data
const makeRand = seed => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const todayUtc = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
};
const DAY = 86400000;
const daysAgo = n => new Date(todayUtc() - n * DAY);
const inDays = n => new Date(todayUtc() + n * DAY);

const seedDatabase = async () => {
  // 1. Settings and categories
  await Setting.findOneAndUpdate(
    { key: 'treasury' },
    { $set: { alertThreshold: 2500000, baseCurrency: 'INR', companyName: 'Northwind Traders Pvt Ltd' } },
    { upsert: true, new: true }
  );
  const cat = {};
  for (const c of categoryList) {
    cat[c.name] = await Category.findOneAndUpdate({ name: c.name }, { $set: c }, { upsert: true, new: true });
  }
  console.log(`✅ ${categoryList.length} categories`);

  // 2. Users
  const users = bag();
  for (const demoUser of demoUsers) {
    users[demoUser.role] = await User.findOneAndUpdate(
      { role: demoUser.role, isDemo: true },
      { $set: { ...demoUser, isDemo: true, isActive: true, password: bcrypt.hashSync(demoUser.demoPassword, 10) } },
      { upsert: true, new: true }
    );
  }
  console.log(`✅ ${demoUsers.length} demo users`);

  // 3. Bank accounts
  const acc = {};
  for (const a of accountList) {
    acc[a.name] = await BankAccount.findOneAndUpdate({ name: a.name }, { $set: { ...a, currency: 'INR', status: 'active' } }, { upsert: true, new: true });
  }
  console.log(`✅ ${accountList.length} bank accounts`);

  // 4. Transactions (about 6 months, so the forecast can learn monthly patterns). Each has a unique reference so the seed can run twice safely.
  const rand = makeRand(20240611);
  const between = (lo, hi) => Math.round(lo + rand() * (hi - lo));
  const pick = list => list[Math.floor(rand() * list.length)];
  const txs = [];
  const add = (account, date, description, payee, amount, type, category, source = '') =>
    txs.push({ account: acc[account]._id, date, description, payee, amount, type, category: cat[category]._id, categorySource: source || 'ai', aiConfidence: source === 'manual' ? 1 : 0.85 });

  // Monthly recurring items anchored to a day of the month
  const now = new Date(todayUtc());
  const monthly = (day, fn) => {
    for (let m = 0; m <= 6; m++) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, day, 12));
      const age = (todayUtc() - d.getTime()) / DAY;
      if (age >= 0 && age <= 185) fn(d, d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }));
    }
  };
  monthly(1, (d, mon) => add('Operating Account', d, `Monthly salary - ${mon}`, 'Payroll Run', between(955000, 965000), 'outflow', 'Salary', 'rule'));
  monthly(5, (d, mon) => add('Operating Account', d, `Office rent - ${mon}`, 'Prestige Realty Lease', 240000, 'outflow', 'Rent', 'rule'));
  monthly(8, (d, mon) => add('Operating Account', d, `Retainer payment - ${mon}`, 'Apex Retail Group', between(445000, 455000), 'inflow', 'Sales', 'rule'));
  monthly(12, (d, mon) => add('Operating Account', d, `Electricity and broadband - ${mon}`, 'BESCOM and Jio Fiber', between(40000, 44000), 'outflow', 'Utilities'));
  monthly(15, (d, mon) => add('Operating Account', d, `Cloud and SaaS subscriptions - ${mon}`, 'AWS and Google Workspace', between(56000, 60000), 'outflow', 'Software'));
  monthly(20, (d, mon) => add('Operating Account', d, `GST payment - ${mon}`, 'GST Network', between(305000, 318000), 'outflow', 'Tax', 'rule'));
  monthly(28, (d, mon) => add('Reserve Savings', d, `Interest credited - ${mon}`, 'Kotak Mahindra Bank', between(12000, 13000), 'inflow', 'Interest Income'));

  // Weekly logistics
  for (let w = 0; w < 26; w++) {
    add('Operating Account', daysAgo(3 + w * 7), 'Freight and logistics', 'Metro Logistics', between(23500, 25500), 'outflow', 'Vendor', 'rule');
  }
  // Irregular packaging orders (history for the anomaly check)
  [131, 108, 84, 73, 49, 32, 16].forEach(d => add('Operating Account', daysAgo(d), 'Packaging material order', 'Zenith Packaging', between(41000, 49000), 'outflow', 'Vendor'));
  // Customer sales
  const customers = ['BlueWave Infra', 'Kestrel Foods', 'Lumen Retail', 'Orchid Pharma', 'Summit Textiles', 'Harbor Hospitality', 'Pinecrest Schools', 'Delta Motors'];
  for (let i = 0; i < 60; i++) {
    const customer = pick(customers);
    add(i % 5 === 0 ? 'Collections Account' : 'Operating Account', daysAgo(between(2, 179)), `Invoice INV-${2100 + i} payment received`, customer, between(60000, 210000), 'inflow', 'Sales');
  }
  // Misc vendor spend
  const vendors = ['Apex Print Works', 'Greenleaf Cleaning', 'Sunrise Stationers', 'Kaveri Facility Services', 'BrightSpark Electricals', 'Orion Office Supplies'];
  for (let i = 0; i < 52; i++) {
    add('Operating Account', daysAgo(between(2, 179)), 'Supplies and services purchase', pick(vendors), between(4000, 38000), 'outflow', 'Vendor');
  }
  add('Operating Account', daysAgo(81), 'Insurance premium', 'Vertex Insurance Brokers', 165000, 'outflow', 'Other', 'manual');
  // Travel and meals
  const trips = [['Uber ride', 'Uber'], ['Team lunch', 'Zomato'], ['Client trip train tickets', 'IRCTC'], ['Hotel stay client visit', 'Hotel Leela'], ['Cab to airport', 'Ola']];
  for (let i = 0; i < 28; i++) {
    const t = pick(trips);
    add('Petty Cash Wallet', daysAgo(between(1, 178)), t[0], t[1], between(600, 9500), 'outflow', 'Travel & Meals');
  }
  // Today and yesterday, so the daily cards are never empty
  add('Collections Account', daysAgo(0), 'Invoice INV-2199 payment received', 'Kestrel Foods', 185000, 'inflow', 'Sales');
  add('Collections Account', daysAgo(0), 'Invoice INV-2200 payment received', 'Lumen Retail', 96000, 'inflow', 'Sales');
  add('Operating Account', daysAgo(0), 'Supplies and services purchase', 'Sunrise Stationers', 14200, 'outflow', 'Vendor');
  add('Petty Cash Wallet', daysAgo(0), 'Team lunch', 'Zomato', 3800, 'outflow', 'Travel & Meals');
  add('Collections Account', daysAgo(1), 'Invoice INV-2198 payment received', 'Harbor Hospitality', 142000, 'inflow', 'Sales');
  add('Operating Account', daysAgo(1), 'Supplies and services purchase', 'Greenleaf Cleaning', 9600, 'outflow', 'Vendor');
  // Paid-payment history for the vendors we will see in the payment queue
  ['Apex Print Works', 'Greenleaf Cleaning', 'Orion Office Supplies'].forEach((v, i) =>
    add('Operating Account', daysAgo(40 + i * 9), 'Supplies and services purchase', v, between(9000, 22000), 'outflow', 'Vendor')
  );

  const ops = txs.map((t, i) => ({
    updateOne: { filter: { reference: `SEED-${String(i + 1).padStart(4, '0')}` }, update: { $set: { ...t, reference: `SEED-${String(i + 1).padStart(4, '0')}` } }, upsert: true }
  }));
  await Transaction.bulkWrite(ops);
  console.log(`✅ ${txs.length} transactions`);

  // 5. Payments: every status. Paid ones get a linked outflow transaction.
  const treasurer = users.treasurer._id;
  const admin = users.admin._id;
  const paymentList = [
    // paid
    { reference: 'PAY-1001', payee: 'BrightSpark Electricals', amount: 31800, due: -30, status: 'paid', cat: 'Vendor', note: 'Workshop lighting upgrade' },
    { reference: 'PAY-1002', payee: 'Nimbus Cloud Services', amount: 58000, due: -9, status: 'paid', cat: 'Software', note: 'Annual hosting renewal' },
    { reference: 'PAY-1003', payee: 'Sunrise Stationers', amount: 12400, due: -22, status: 'paid', cat: 'Vendor', note: 'Office stationery' },
    { reference: 'PAY-1004', payee: 'Kaveri Facility Services', amount: 27500, due: -14, status: 'paid', cat: 'Vendor', note: 'Quarterly housekeeping' },
    // approved
    { reference: 'PAY-1005', payee: 'Apex Print Works', amount: 22400, due: 2, status: 'approved', cat: 'Vendor', note: 'Brochures and packaging inserts' },
    { reference: 'PAY-1006', payee: 'Greenleaf Cleaning', amount: 18900, due: 4, status: 'approved', cat: 'Vendor', note: 'Monthly cleaning contract' },
    { reference: 'PAY-1007', payee: 'Vertex Insurance Brokers', amount: 180000, due: 9, status: 'approved', cat: 'Other', note: 'Annual property insurance premium' },
    // pending, including three that the AI will flag
    { reference: 'PAY-1008', payee: 'Metro Logistics', amount: 26200, due: 1, status: 'pending', cat: 'Vendor', note: 'Weekly freight run' },
    { reference: 'PAY-1009', payee: 'Orion Office Supplies', amount: 18750, due: 3, status: 'pending', cat: 'Vendor', note: 'Printer and toner order' },
    { reference: 'PAY-1010', payee: 'Orion Office Supplies', amount: 18750, due: 5, status: 'pending', cat: 'Vendor', note: 'Printer and toner order (resubmitted)' },
    { reference: 'PAY-1011', payee: 'Zenith Packaging', amount: 480000, due: 6, status: 'pending', cat: 'Vendor', note: 'Bulk packaging order' },
    { reference: 'PAY-1012', payee: 'Helix Consulting LLP', amount: 125000, due: 7, status: 'pending', cat: 'Other', note: 'Process audit advisory' },
    // rejected
    { reference: 'PAY-1013', payee: 'QuickShip Express', amount: 89000, due: -5, status: 'rejected', cat: 'Vendor', note: 'Rejected: rate card not agreed' }
  ];
  const flagText = {
    'PAY-1009': [{ code: 'duplicate', severity: 'high', message: 'Possible duplicate: ₹18,750 to Orion Office Supplies already scheduled on the same week.' }],
    'PAY-1010': [{ code: 'duplicate', severity: 'high', message: 'Possible duplicate: ₹18,750 to Orion Office Supplies already scheduled on the same week.' }],
    'PAY-1011': [{ code: 'outlier', severity: 'high', message: '₹4,80,000 is about 10× the usual ₹45,000 paid to Zenith Packaging.' }],
    'PAY-1012': [{ code: 'new_payee', severity: 'low', message: 'First payment to Helix Consulting LLP. Verify bank details before approving.' }]
  };
  for (const p of paymentList) {
    const paid = p.status === 'paid';
    const approved = p.status === 'approved' || paid;
    const payment = await Payment.findOneAndUpdate(
      { reference: p.reference },
      {
        $set: {
          reference: p.reference,
          payee: p.payee,
          amount: p.amount,
          dueDate: p.due < 0 ? daysAgo(-p.due) : inDays(p.due),
          account: acc['Operating Account']._id,
          category: cat[p.cat]._id,
          status: p.status,
          notes: p.note,
          createdBy: treasurer,
          anomalies: flagText[p.reference] || [],
          ...(approved ? { approvedBy: admin, approvedAt: daysAgo(Math.max(0, -p.due + 1)) } : {}),
          ...(paid ? { paidAt: daysAgo(-p.due) } : {})
        }
      },
      { upsert: true, new: true }
    );
    if (paid) {
      const tx = await Transaction.findOneAndUpdate(
        { reference: p.reference },
        {
          $set: {
            account: acc['Operating Account']._id,
            date: daysAgo(-p.due),
            description: `Payment ${p.reference} to ${p.payee}`,
            payee: p.payee,
            amount: p.amount,
            type: 'outflow',
            category: cat[p.cat]._id,
            categorySource: 'manual',
            aiConfidence: 1,
            payment: payment._id,
            reference: p.reference
          }
        },
        { upsert: true, new: true }
      );
      await Payment.updateOne({ _id: payment._id }, { $set: { transaction: tx._id } });
    }
  }
  console.log(`✅ ${paymentList.length} payments`);

  // 6. Forecast items (future, plus realized ones in the past)
  const items = [
    { title: 'BlueWave Infra: milestone 2 payment', type: 'inflow', amount: 650000, day: 19, cat: 'Sales', recurrence: 'none', status: 'expected' },
    { title: 'Kestrel Foods: delayed invoice', type: 'inflow', amount: 350000, day: 6, cat: 'Sales', recurrence: 'none', status: 'expected' },
    { title: 'Export order: Nordic Home', type: 'inflow', amount: 320000, day: 40, cat: 'Sales', recurrence: 'none', status: 'expected' },
    { title: 'Equipment lease: CNC line', type: 'outflow', amount: 75000, day: 11, cat: 'Other', recurrence: 'monthly', status: 'expected' },
    { title: 'Office renovation deposit', type: 'outflow', amount: 210000, day: 33, cat: 'Other', recurrence: 'none', status: 'expected' },
    { title: 'Advance tax instalment', type: 'outflow', amount: 2200000, day: 50, cat: 'Tax', recurrence: 'none', status: 'expected' },
    { title: 'Orchid Pharma: milestone payment', type: 'inflow', amount: 240000, day: -16, cat: 'Sales', recurrence: 'none', status: 'realized' },
    { title: 'Packaging bulk order', type: 'outflow', amount: 90000, day: -23, cat: 'Vendor', recurrence: 'none', status: 'realized' }
  ];
  for (const it of items) {
    await ForecastItem.findOneAndUpdate(
      { title: it.title },
      { $set: { title: it.title, type: it.type, amount: it.amount, expectedDate: it.day < 0 ? daysAgo(-it.day) : inDays(it.day), category: cat[it.cat]._id, recurrence: it.recurrence, status: it.status, notes: '' } },
      { upsert: true, new: true }
    );
  }
  console.log(`✅ ${items.length} forecast items`);

  // 7. Categorisation rules the AI starts with (users add more by correcting categories)
  const rules = [
    ['metro logistics', 'Vendor'], ['payroll run', 'Salary'], ['prestige realty', 'Rent'], ['gst network', 'Tax'],
    ['apex retail', 'Sales'], ['uber', 'Travel & Meals'], ['zomato', 'Travel & Meals'], ['aws', 'Software'],
    ['bescom', 'Utilities'], ['zenith packaging', 'Vendor']
  ];
  for (const r of rules) {
    await CategoryRule.findOneAndUpdate({ keyword: r[0] }, { $set: { keyword: r[0], category: cat[r[1]]._id, source: 'seed' }, $setOnInsert: { hits: 3 } }, { upsert: true, new: true });
  }
  console.log(`✅ ${rules.length} category rules`);

  const accounts = await BankAccount.find().lean();
  for (const a of accounts) {
    const agg = await Transaction.aggregate([{ $match: { account: a._id } }, { $group: { _id: '$type', t: { $sum: '$amount' } } }]);
    const i = (agg.find(x => x._id === 'inflow') || {}).t || 0;
    const o = (agg.find(x => x._id === 'outflow') || {}).t || 0;
    console.log(`   ${a.name}: balance ${a.openingBalance + i - o} (net flow ${i - o})`);
  }
};

const runSeed = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;
    const dbName = process.env.DB_NAME;
    if (!mongoUri) {
      console.error('❌ Error: MONGODB_URI environment variable is not defined');
      console.error('Please ensure MONGODB_URI is set in your .env file');
      process.exit(1);
    }
    if (!dbName) {
      console.error('❌ Error: DB_NAME environment variable is not defined');
      console.error('Please ensure DB_NAME is set in your .env file');
      process.exit(1);
    }
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, socketTimeoutMS: 5000 });
    console.log(`✅ Connected successfully to database: ${dbName}`);
    console.log('🚀 Starting database seeding...\n');
    await seedDatabase();
    console.log('🔌 Closing connection...');
    await mongoose.connection.close();
    console.log('✅ Connection closed');
    console.log('✨ Seed script completed successfully\n');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed script failed:', error);
    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
        console.log('🔌 Connection closed after error');
      }
    } catch (closeError) {
      console.error('❌ Error closing connection:', closeError);
    }
    process.exit(1);
  }
};
runSeed().catch(console.error);
