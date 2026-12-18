export const fields = ["date", "type", "time"] as const;
export type Field = typeof fields[number];
export type Selection = Partial<Record<Field, string>>;
export type Ticket = Record<Field, string> & { id: number; stock: number; price: number };

export const tickets: Ticket[] = [
  { id: 1, date: "周六", type: "成人票", time: "上午", stock: 10, price: 120 },
  { id: 2, date: "周六", type: "儿童票", time: "下午", stock: 5, price: 60 },
  { id: 3, date: "周日", type: "成人票", time: "下午", stock: 8, price: 150 },
  { id: 4, date: "周日", type: "儿童票", time: "上午", stock: 0, price: 70 },
];

export function matches(ticket: Ticket, selected: Selection) {
  return fields.every(key => !selected[key] || selected[key] === ticket[key]);
}

// 同一行选项互相替换。先匹配规格，再查库存，以区分没有这个组合和售罄。
export function inspectOption(list: Ticket[], selected: Selection, key: Field, value: string) {
  const trial = { ...selected, [key]: value };
  const variants = list.filter(ticket => matches(ticket, trial));
  const available = variants.filter(ticket => ticket.stock > 0);
  const reason = available.length ? "" : variants.length ? "已售罄" : "无此组合";
  return { variants, available, reason };
}
