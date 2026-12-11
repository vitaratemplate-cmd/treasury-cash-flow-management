import Category from '../../models/Category';
import CategoryRule from '../../models/CategoryRule';
import { norm } from '../../utils/dates';

// Built-in keywords per category name. Learned rules (CategoryRule) always win over these.
const BUILT_IN = {
  Sales: ['invoice', 'sales', 'customer', 'receipt', 'order payment', 'upi collection', 'milestone', 'retainer', 'neft cr'],
  'Interest Income': ['interest', 'int pd', 'fd maturity', 'dividend'],
  'Other Income': ['refund', 'cashback', 'reversal', 'subsidy'],
  Salary: ['salary', 'payroll', 'wages', 'stipend', 'bonus'],
  Rent: ['rent', 'lease', 'landlord', 'co working', 'coworking'],
  Vendor: ['vendor', 'supplies', 'supplier', 'traders', 'logistics', 'packaging', 'freight', 'purchase', 'wholesale', 'enterprises'],
  Tax: ['gst', 'tds', 'income tax', 'advance tax', 'cbdt', 'professional tax', 'pf ', 'esic'],
  Utilities: ['electricity', 'bescom', 'water', 'broadband', 'internet', 'jio', 'airtel', 'telephone', 'power bill'],
  Software: ['aws', 'google workspace', 'microsoft', 'subscription', 'saas', 'github', 'slack', 'zoom', 'notion', 'software'],
  'Travel & Meals': ['uber', 'ola', 'flight', 'hotel', 'irctc', 'zomato', 'swiggy', 'restaurant', 'cab', 'meal']
};

export const suggestCategory = async (input) => {
  const text = norm(`${input.payee || ''} ${input.description || ''}`);
  const type = input.type;
  const categories = await Category.find(type ? { type } : {}).lean();
  const byName = {};
  categories.forEach(c => {
    byName[c.name] = c;
  });

  // 1. Learned rules: strongest signal, confidence grows with how often the rule was confirmed
  const rules = await CategoryRule.find().populate('category').lean();
  let best = null;
  rules.forEach(r => {
    if (!r.category || (type && r.category['type'] !== type)) return;
    if (text.includes(r.keyword)) {
      const conf = Math.min(0.98, 0.9 + Math.min(r.hits, 8) * 0.01);
      if (!best || conf > best.confidence || r.keyword.length > best.keyword.length) {
        best = { category: r.category, confidence: conf, source: 'rule', keyword: r.keyword };
      }
    }
  });
  if (best) return best;

  // 2. Built-in keywords
  let top = null;
  Object.keys(BUILT_IN).forEach(name => {
    const cat = byName[name];
    if (!cat) return;
    const hits = BUILT_IN[name].filter(k => text.includes(k));
    if (hits.length) {
      const conf = Math.min(0.9, 0.72 + hits.length * 0.06);
      if (!top || conf > top.confidence) top = { category: cat, confidence: conf, source: 'ai', keyword: hits[0] };
    }
  });
  if (top) return top;

  // 3. Fallback
  const fallbackName = type === 'inflow' ? 'Other Income' : 'Other';
  return { category: byName[fallbackName] || categories[0] || null, confidence: 0.3, source: 'ai', keyword: '' };
};

// Remember a user correction so the same payee/description is categorised correctly next time.
export const learnRule = async (input, categoryId) => {
  // Prefer the payee. Without one, learn the whole description (digits removed) so one correction
  // never changes unrelated transactions that merely share a common word.
  const payee = norm(input.payee);
  const description = norm(input.description).replace(/[0-9]+/g, '').replace(/\s+/g, ' ').trim();
  const keyword = (payee.length >= 3 ? payee : description).slice(0, 60);
  if (!keyword || !categoryId) return null;
  return CategoryRule.findOneAndUpdate(
    { keyword },
    { $set: { category: categoryId, source: 'learned' }, $inc: { hits: 1 } },
    { upsert: true, new: true }
  );
};
