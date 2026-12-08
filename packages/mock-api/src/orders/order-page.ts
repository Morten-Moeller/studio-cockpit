import {
  OrderStatus,
  type Customer,
  type Order,
  type OrderListItem,
  type OrderListQuery,
  type OrderSort,
  type Page,
} from '@studio-cockpit/schema';

type Compare = (left: OrderListItem, right: OrderListItem) => number;

const COLLATION_LOCALE = 'de';

function compareNumbers(left: number, right: number): number {
  return left - right;
}

function compareIds(left: OrderListItem, right: OrderListItem): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

const COMPARE_BY_SORT: Record<OrderSort, Compare> = {
  SHOOT_AT: (left, right) => compareNumbers(Date.parse(left.shootAt), Date.parse(right.shootAt)),
  CREATED_AT: (left, right) =>
    compareNumbers(Date.parse(left.createdAt), Date.parse(right.createdAt)),
  TITLE: (left, right) => left.title.localeCompare(right.title, COLLATION_LOCALE),
  CUSTOMER_NAME: (left, right) =>
    left.customerName.localeCompare(right.customerName, COLLATION_LOCALE),
  FEE: (left, right) => compareNumbers(left.fee.amountMinor, right.fee.amountMinor),
  STATUS: (left, right) =>
    compareNumbers(
      OrderStatus.options.indexOf(left.status),
      OrderStatus.options.indexOf(right.status),
    ),
};

export class OrderWithoutCustomer extends Error {
  constructor(orderId: string) {
    super(`The order ${orderId} names a customer that does not exist.`);
    this.name = 'OrderWithoutCustomer';
  }
}

function toListItem(order: Order, customerNames: Map<string, string>): OrderListItem {
  const customerName = customerNames.get(order.customerId);
  if (customerName === undefined) {
    throw new OrderWithoutCustomer(order.id);
  }
  return {
    id: order.id,
    customerId: order.customerId,
    customerName,
    status: order.status,
    shootType: order.shootType,
    title: order.title,
    shootAt: order.shootAt,
    durationMinutes: order.durationMinutes,
    location: order.location,
    fee: order.fee,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function matches(item: OrderListItem, query: OrderListQuery): boolean {
  if (query.status !== undefined && item.status !== query.status) {
    return false;
  }
  if (query.customerId !== undefined && item.customerId !== query.customerId) {
    return false;
  }
  const shootMs = Date.parse(item.shootAt);
  if (query.shootFrom !== undefined && shootMs < Date.parse(query.shootFrom)) {
    return false;
  }
  if (query.shootTo !== undefined && shootMs > Date.parse(query.shootTo)) {
    return false;
  }
  const search = query.q?.trim().toLowerCase() ?? '';
  if (search === '') {
    return true;
  }
  return [item.title, item.customerName, item.location].some((text) =>
    text.toLowerCase().includes(search),
  );
}

function slicePage<Item>(
  items: Item[],
  { page, pageSize }: { page: number; pageSize: number },
): Page<Item> {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    totalItems: items.length,
    totalPages: Math.ceil(items.length / pageSize),
  };
}

export function selectOrderPage(
  orders: Order[],
  customers: Customer[],
  query: OrderListQuery,
): Page<OrderListItem> {
  const customerNames = new Map(customers.map((customer) => [customer.id, customer.name]));
  const compare = COMPARE_BY_SORT[query.sort];
  const direction = query.direction === 'DESC' ? -1 : 1;
  const items = orders
    .map((order) => toListItem(order, customerNames))
    .filter((item) => matches(item, query))
    .sort((left, right) => direction * compare(left, right) || compareIds(left, right));
  return slicePage(items, query);
}
