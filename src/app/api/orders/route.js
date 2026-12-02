import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [orders] = await pool.query(`
      SELECT 
        o.order_id, o.order_date, o.order_type, o.order_status,
        COALESCE(c.cust_name, 'Walk-In Customer') AS cust_name,
        COALESCE(e.emp_name, '-') AS emp_name,
        pm.met_name,
        py.pay_sum,
        py.pay_status,
        s.ship_courier,
        s.ship_status
      FROM orders o
      LEFT JOIN customer c ON o.cust_id = c.cust_id
      LEFT JOIN employee e ON o.emp_id = e.emp_id
      LEFT JOIN payment py ON o.order_id = py.order_id
      LEFT JOIN payment_method pm ON py.met_id = pm.met_id
      LEFT JOIN shipment s ON o.order_id = s.order_id
      ORDER BY o.order_date DESC, o.order_id DESC
      LIMIT 30
    `);
    return NextResponse.json({ orders });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const { order_type, cust_id, emp_id, met_id, items, ship_address, ship_city, ship_courier } = body;

    if (!met_id || !items || items.length === 0) {
      return NextResponse.json({ error: 'Item keranjang atau metode bayar belum dipilih' }, { status: 400 });
    }

    if (order_type === 'ONLINE' && !cust_id) {
      return NextResponse.json({ error: 'Order ONLINE wajib memilih Customer' }, { status: 400 });
    }

    if (order_type === 'KASIR' && !emp_id) {
      return NextResponse.json({ error: 'Order KASIR wajib memilih Employee pengurus' }, { status: 400 });
    }

    await connection.beginTransaction();

    const finalCustId = order_type === 'ONLINE' ? cust_id : (cust_id || null);
    const finalEmpId = order_type === 'KASIR' ? emp_id : null;
    const initialStatus = order_type === 'KASIR' ? 'SELESAI' : 'MENUNGGU_PEMBAYARAN';

    const [orderRes] = await connection.query(
      `INSERT INTO orders (cust_id, emp_id, order_type, order_status) VALUES (?, ?, ?, ?)`,
      [finalCustId, finalEmpId, order_type, initialStatus]
    );
    const orderId = orderRes.insertId;

    let totalSum = 0;

    for (const item of items) {
      const [stockRows] = await connection.query(
        `SELECT st_qty FROM stock WHERE prod_id = ? FOR UPDATE`,
        [item.prod_id]
      );

      if (stockRows.length === 0 || stockRows[0].st_qty < item.qty) {
        throw new Error(`Stok "${item.prod_name}" tidak mencukupi`);
      }

      await connection.query(
        `INSERT INTO order_detail (order_id, prod_id, od_qty, od_unit_price) VALUES (?, ?, ?, ?)`,
        [orderId, item.prod_id, item.qty, item.prod_price]
      );

      await connection.query(
        `UPDATE stock SET st_qty = st_qty - ? WHERE prod_id = ?`,
        [item.qty, item.prod_id]
      );

      totalSum += Number(item.prod_price) * Number(item.qty);
    }

    const payStatus = order_type === 'KASIR' ? 'BERHASIL' : 'MENUNGGU';
    const refPrefix = order_type === 'KASIR' ? 'POS' : 'WEB';

    await connection.query(
      `INSERT INTO payment (order_id, met_id, pay_sum, pay_status, pay_reference) VALUES (?, ?, ?, ?, ?)`,
      [orderId, met_id, totalSum, payStatus, `${refPrefix}-${Date.now()}`]
    );

    if (order_type === 'ONLINE') {
      await connection.query(
        `INSERT INTO shipment (order_id, ship_courier, ship_address, ship_city, ship_status) VALUES (?, ?, ?, ?, 'MENUNGGU_PENGIRIMAN')`,
        [orderId, ship_courier || 'COD', ship_address || 'Sekretariat HMIF Unsoed', ship_city || 'Purbalingga']
      );
    }

    await connection.commit();
    return NextResponse.json({ success: true, order_id: orderId, total: totalSum });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}
