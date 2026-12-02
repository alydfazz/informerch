import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [products] = await pool.query(`
      SELECT 
        p.prod_id, p.prod_name, p.prod_desc, p.prod_price, 
        c.cat_id, c.cat_name, COALESCE(s.st_qty, 0) AS st_qty
      FROM product p
      INNER JOIN category c ON p.cat_id = c.cat_id
      LEFT JOIN stock s ON p.prod_id = s.prod_id
      ORDER BY c.cat_id ASC, p.prod_id ASC
    `);

    const [categories] = await pool.query('SELECT * FROM category ORDER BY cat_id ASC');
    const [paymentMethods] = await pool.query('SELECT * FROM payment_method ORDER BY met_id ASC');
    const [customers] = await pool.query('SELECT cust_id, cust_name, cust_email, cust_add FROM customer ORDER BY cust_name ASC');
    const [employees] = await pool.query('SELECT emp_id, emp_name, emp_email FROM employee ORDER BY emp_name ASC');

    return NextResponse.json({
      products,
      categories,
      paymentMethods,
      customers,
      employees,
    });
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
