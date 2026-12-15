/**
 * Official Documentation:
 * - React Components & Hooks: https://react.dev/reference/react
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - sql.js (SQLite WebAssembly): https://sql.js.org/
 */
export const DEFAULT_CRM_PLUGIN_CODE = `import React, { useState, useEffect, useMemo } from 'react';

export default function CustomerCrmPlugin({ gaw }) {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    id: '',
    company_name: '',
    contact_name: '',
    contact_title: '',
    city: '',
    country: '',
    phone: '',
    credit_limit: 10000,
    status: 'ACTIVE'
  });

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  const loadCustomers = () => {
    try {
      const data = gaw.db.queryObjects(
        'SELECT id, company_name, contact_name, contact_title, city, country, phone, credit_limit, status FROM customers ORDER BY company_name ASC'
      );
      setCustomers(data);
    } catch (err) {
      gaw.toast.error('Failed to load customers: ' + err.message);
    }
  };

  const formatStatusLabel = (st) => {
    if (st === 'ALL') return 'All';
    if (st === 'ACTIVE') return 'Active';
    if (st === 'VIP') return 'Vip';
    if (st === 'HOLD') return 'Hold';
    return st || 'Active';
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  useEffect(() => {
    loadCustomers();
    const unsub = gaw.eventBus.on('db_changed', loadCustomers);
    return unsub;
  }, []);

  const filtered = useMemo(() => {
    return customers.filter(c => {
      const matchSearch =
        (c.company_name || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.contact_name || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.city || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.country || '').toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [customers, search, statusFilter]);

  const stats = useMemo(() => {
    const totalCredit = customers.reduce((sum, c) => sum + (Number(c.credit_limit) || 0), 0);
    const activeCount = customers.filter(c => c.status === 'ACTIVE').length;
    return { count: customers.length, totalCredit, activeCount };
  }, [customers]);

  const handleCreateCustomer = (e) => {
    e.preventDefault();
    if (!newCustomer.company_name.trim()) {
      gaw.toast.warning('Company name is required');
      return;
    }
    const id = newCustomer.id.trim() || 'CUST-' + Math.floor(1000 + Math.random() * 9000);
    try {
      gaw.db.run(
        'INSERT INTO customers (id, company_name, contact_name, contact_title, city, country, phone, credit_limit, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id,
          newCustomer.company_name,
          newCustomer.contact_name,
          newCustomer.contact_title,
          newCustomer.city,
          newCustomer.country,
          newCustomer.phone,
          Number(newCustomer.credit_limit) || 0,
          newCustomer.status
        ]
      );
      gaw.toast.success('Customer ' + newCustomer.company_name + ' created in SQLite!');
      setIsModalOpen(false);
      setNewCustomer({
        id: '',
        company_name: '',
        contact_name: '',
        contact_title: '',
        city: '',
        country: '',
        phone: '',
        credit_limit: 10000,
        status: 'ACTIVE'
      });
      loadCustomers();
      gaw.eventBus.emit('db_changed');
    } catch (err) {
      gaw.toast.error('Failed to create customer: ' + err.message);
    }
  };

  const handleDelete = async (cust) => {
    const ok = await gaw.dialog.confirm('Are you sure you want to delete customer "' + cust.company_name + '"?');
    if (!ok) return;
    try {
      gaw.db.run('DELETE FROM customers WHERE id = ?', [cust.id]);
      gaw.toast.info('Customer deleted.');
      if (selectedCustomer?.id === cust.id) setSelectedCustomer(null);
      loadCustomers();
      gaw.eventBus.emit('db_changed');
    } catch (err) {
      gaw.toast.error('Cannot delete customer: ' + err.message);
    }
  };

  return (
    <div className={'flex flex-col min-h-full p-6 pb-20 ' + (isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800')}>
      {/* Top Header */}
      <div className={'flex flex-wrap items-center justify-between gap-4 pb-5 border-b ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className={'text-xl font-bold tracking-tight ' + (isDark ? 'text-white' : 'text-slate-900')}>Customer Directory & CRM</h1>
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
              Native SQLite Plugin
            </span>
          </div>
          <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
            Manages client accounts, credit limits, and orders directly inside this .db file.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => gaw.navigation.openQuery('SELECT * FROM customers;')}
            className={'px-3 py-1.5 text-xs font-medium rounded border transition ' + (
              isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
            )}
          >
            Open in SQL IDE
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-500 text-white shadow transition"
          >
            + New Customer
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 @[500px]:grid-cols-3 gap-4 my-5 cq-stack">
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium tracking-wider ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Total Accounts</span>
          <div className={'text-2xl font-bold mt-1 ' + (isDark ? 'text-white' : 'text-slate-900')}>{stats.count}</div>
          <div className="text-[11px] text-emerald-500 mt-1">{stats.activeCount} active accounts</div>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium tracking-wider ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Total Credit Limit</span>
          <div className="text-2xl font-bold text-emerald-500 mt-1">{'$' + stats.totalCredit.toLocaleString()}</div>
          <div className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Authorized credit line pool</div>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium tracking-wider ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Average Credit Line</span>
          <div className="text-2xl font-bold text-blue-500 mt-1">
            {'$' + (stats.count ? Math.round(stats.totalCredit / stats.count).toLocaleString() : 0)}
          </div>
          <div className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Per active enterprise account</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by company, contact, city, country..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={'w-full px-3 py-1.5 text-xs rounded border focus:outline-none focus:border-blue-500 ' + (
              isDark ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
            )}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Status:</span>
          {['ALL', 'ACTIVE', 'VIP', 'HOLD'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={'px-2.5 py-1 text-xs rounded font-medium transition ' + (
                statusFilter === st
                  ? 'bg-blue-600 text-white shadow'
                  : isDark
                  ? 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-200 text-slate-600 hover:text-slate-900'
              )}
            >
              {formatStatusLabel(st)}
            </button>
          ))}
        </div>
      </div>

      {/* Table & Detail Split */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
        <div className={'flex-1 rounded-xl border overflow-auto shadow-sm ' + (isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200')}>
          <table className="w-full text-left text-xs border-collapse">
            <thead className={'sticky top-0 font-semibold border-b ' + (isDark ? 'bg-slate-800/90 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-200')}>
              <tr>
                <th className="py-2.5 px-3">Company</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">Location</th>
                <th className="py-2.5 px-3">Credit Limit</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={'divide-y ' + (isDark ? 'divide-slate-800/60 text-slate-300' : 'divide-slate-200 text-slate-700')}>
              {filtered.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  className={'cursor-pointer transition ' + (
                    isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
                  ) + ' ' + (
                    selectedCustomer?.id === c.id
                      ? (isDark ? 'bg-blue-950/40 border-l-2 border-blue-500' : 'bg-blue-50/70 border-l-2 border-blue-500')
                      : ''
                  )}
                >
                  <td className={'py-2 px-3 font-medium ' + (isDark ? 'text-white' : 'text-slate-900')}>{c.company_name}</td>
                  <td className="py-2 px-3">
                    <div>{c.contact_name}</div>
                    <div className={'text-[10px] ' + (isDark ? 'text-slate-500' : 'text-slate-400')}>{c.contact_title}</div>
                  </td>
                  <td className={'py-2 px-3 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>{c.city}, {c.country}</td>
                  <td className="py-2 px-3 font-mono text-emerald-500 font-semibold">{'$' + Number(c.credit_limit || 0).toLocaleString()}</td>
                  <td className="py-2 px-3">
                    <span className={'px-2 py-0.5 rounded text-[10px] font-semibold ' + (
                      c.status === 'ACTIVE'
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : c.status === 'VIP'
                        ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                        : 'bg-red-500/20 text-red-500'
                    )}>
                      {formatStatusLabel(c.status)}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(c);
                      }}
                      className="px-2 py-1 text-[11px] text-red-500 hover:text-red-400 hover:bg-red-500/10 rounded transition"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    No customers match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Selected Customer Panel */}
        {selectedCustomer && (
          <div className={'w-80 flex-shrink-0 rounded-xl border p-4 flex flex-col justify-between overflow-auto shadow-sm ' + (
            isDark ? 'bg-slate-800/90 border-slate-700/80' : 'bg-white border-slate-200'
          )}>
            <div>
              <div className={'flex items-center justify-between border-b pb-3 ' + (isDark ? 'border-slate-700' : 'border-slate-200')}>
                <span className="text-xs font-semibold text-blue-500 tracking-wider">Account Dossier</span>
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className={'text-xs p-1 ' + (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900')}
                >
                  ✕
                </button>
              </div>
              <div className="mt-3">
                <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>{selectedCustomer.company_name}</h3>
                <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>{selectedCustomer.contact_name} ({selectedCustomer.contact_title})</p>
              </div>

              <div className="mt-4 space-y-2 text-xs">
                <div className={'flex justify-between py-1 border-b ' + (isDark ? 'border-slate-700/50' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Account ID:</span>
                  <span className={'font-mono font-medium ' + (isDark ? 'text-white' : 'text-slate-900')}>{selectedCustomer.id}</span>
                </div>
                <div className={'flex justify-between py-1 border-b ' + (isDark ? 'border-slate-700/50' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>City / Country:</span>
                  <span className={isDark ? 'text-white' : 'text-slate-900'}>{selectedCustomer.city}, {selectedCustomer.country}</span>
                </div>
                <div className={'flex justify-between py-1 border-b ' + (isDark ? 'border-slate-700/50' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Phone:</span>
                  <span className={isDark ? 'text-white' : 'text-slate-900'}>{selectedCustomer.phone || 'N/A'}</span>
                </div>
                <div className={'flex justify-between py-1 border-b ' + (isDark ? 'border-slate-700/50' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Credit Limit:</span>
                  <span className="font-mono text-emerald-500 font-bold">{'$' + Number(selectedCustomer.credit_limit || 0).toLocaleString()}</span>
                </div>
                <div className={'flex justify-between py-1 border-b ' + (isDark ? 'border-slate-700/50' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Account Status:</span>
                  <span className="font-semibold text-blue-500">{formatStatusLabel(selectedCustomer.status)}</span>
                </div>
              </div>
            </div>

            <div className={'mt-6 pt-3 border-t space-y-2 ' + (isDark ? 'border-slate-700' : 'border-slate-200')}>
              <button
                onClick={() => {
                  const safeCustomerId = String(selectedCustomer.id || '').replace(/'/g, "''");
                  gaw.navigation.openQuery(
                    "SELECT o.id, o.order_date, o.ship_country, o.total_amount, o.status FROM orders o WHERE o.customer_id = '" +
                      safeCustomerId +
                      "' ORDER BY o.order_date DESC;"
                  );
                }}
                className="w-full py-1.5 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-500 text-white transition text-center shadow"
              >
                View Customer Orders in IDE
              </button>
            </div>
          </div>
        )}
      </div>

      {/* New Customer Modal */}
      {isModalOpen && (
        <div
          onClick={() => setIsModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={'w-full max-w-md rounded-xl p-6 shadow-2xl border ' + (
              isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
            )}
          >
            <h2 className={'text-lg font-bold mb-4 ' + (isDark ? 'text-white' : 'text-slate-900')}>Create New Customer</h2>
            <form onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
              <div>
                <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>Company Name *</label>
                <input
                  type="text"
                  required
                  value={newCustomer.company_name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, company_name: e.target.value })}
                  className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                    isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                  )}
                />
              </div>
              <div className="grid grid-cols-1 @[400px]:grid-cols-2 gap-3 cq-stack">
                <div>
                  <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>Contact Name</label>
                  <input
                    type="text"
                    value={newCustomer.contact_name}
                    onChange={(e) => setNewCustomer({ ...newCustomer, contact_name: e.target.value })}
                    className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                      isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    )}
                  />
                </div>
                <div>
                  <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>Contact Title</label>
                  <input
                    type="text"
                    value={newCustomer.contact_title}
                    onChange={(e) => setNewCustomer({ ...newCustomer, contact_title: e.target.value })}
                    className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                      isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    )}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 @[400px]:grid-cols-2 gap-3 cq-stack">
                <div>
                  <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>City</label>
                  <input
                    type="text"
                    value={newCustomer.city}
                    onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })}
                    className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                      isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    )}
                  />
                </div>
                <div>
                  <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>Country</label>
                  <input
                    type="text"
                    value={newCustomer.country}
                    onChange={(e) => setNewCustomer({ ...newCustomer, country: e.target.value })}
                    className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                      isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    )}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 @[400px]:grid-cols-2 gap-3 cq-stack">
                <div>
                  <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>Credit Limit ($)</label>
                  <input
                    type="number"
                    value={newCustomer.credit_limit}
                    onChange={(e) => setNewCustomer({ ...newCustomer, credit_limit: Number(e.target.value) })}
                    className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                      isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    )}
                  />
                </div>
                <div>
                  <label className={'block mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>Status</label>
                  <select
                    value={newCustomer.status}
                    onChange={(e) => setNewCustomer({ ...newCustomer, status: e.target.value })}
                    className={'w-full px-3 py-1.5 rounded border focus:outline-none focus:border-blue-500 ' + (
                      isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
                    )}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="VIP">Vip</option>
                    <option value="HOLD">Hold</option>
                  </select>
                </div>
              </div>
              <div className={'flex justify-end gap-2 pt-4 border-t ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={'px-3 py-1.5 rounded transition ' + (
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  )}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 font-semibold text-white shadow"
                >
                  Save to SQLite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
`;

export const DEFAULT_INVENTORY_PLUGIN_CODE = `import React, { useState, useEffect, useMemo } from 'react';

export default function InventoryValuatorPlugin({ gaw }) {
  const [products, setProducts] = useState([]);
  const [filterThreshold, setFilterThreshold] = useState(25);
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  const loadProducts = () => {
    try {
      const data = gaw.db.queryObjects(
        'SELECT p.id, p.name, p.sku, p.category_id, c.name as category, p.unit_price, p.units_in_stock, p.reorder_level ' +
        'FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.units_in_stock ASC'
      );
      setProducts(data);
    } catch (err) {
      gaw.toast.error('Failed to load inventory: ' + err.message);
    }
  };

  useEffect(() => {
    loadProducts();
    const unsub = gaw.eventBus.on('db_changed', loadProducts);
    return unsub;
  }, []);

  const categories = useMemo(() => {
    const list = Array.from(new Set(products.map(p => p.category).filter(Boolean)));
    return ['ALL', ...list];
  }, [products]);

  const valuationStats = useMemo(() => {
    let totalItems = 0;
    let totalValue = 0;
    let lowStockCount = 0;

    products.forEach(p => {
      const qty = Number(p.units_in_stock) || 0;
      const price = Number(p.unit_price) || 0;
      totalItems += qty;
      totalValue += qty * price;
      if (qty <= (p.reorder_level || 15)) {
        lowStockCount++;
      }
    });

    return { totalItems, totalValue, lowStockCount, totalSkus: products.length };
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory;
      const matchesThreshold = p.units_in_stock <= filterThreshold;
      return matchesCat && matchesThreshold;
    });
  }, [products, selectedCategory, filterThreshold]);

  const handleRestock = (product, amount = 50) => {
    try {
      gaw.db.run(
        'UPDATE products SET units_in_stock = units_in_stock + ? WHERE id = ?',
        [amount, product.id]
      );
      gaw.toast.success('Restocked ' + product.name + ' (+ ' + amount + ' units)');
      loadProducts();
      gaw.eventBus.emit('db_changed');
    } catch (err) {
      gaw.toast.error('Failed to restock: ' + err.message);
    }
  };

  return (
    <div className={'flex flex-col min-h-full p-6 pb-20 ' + (isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800')}>
      <div className={'flex flex-wrap items-center justify-between gap-4 pb-4 border-b ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
        <div>
          <h1 className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Inventory Valuation & Reorder Desk</h1>
          <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
            Monitor real-time warehouse inventory value, low-stock triggers, and execute immediate batch restocks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const res = gaw.db.query(
                'SELECT p.name, c.name as category, p.unit_price, p.units_in_stock, (p.unit_price * p.units_in_stock) as inventory_value ' +
                'FROM products p LEFT JOIN categories c ON p.category_id = c.id;'
              );
              gaw.navigation.openSpreadsheet(res, 'Inventory Valuation');
            }}
            className="px-3 py-1.5 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white transition shadow"
          >
            Export to Spreadsheet
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 @[450px]:grid-cols-2 @[750px]:grid-cols-4 gap-4 my-5 cq-stack">
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Gross Inventory Value</span>
          <div className="text-2xl font-bold text-emerald-500 mt-1">
            {'$' + Math.round(valuationStats.totalValue).toLocaleString()}
          </div>
          <div className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Current assets on hand</div>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Units In Stock</span>
          <div className={'text-2xl font-bold mt-1 ' + (isDark ? 'text-white' : 'text-slate-900')}>
            {valuationStats.totalItems.toLocaleString()}
          </div>
          <div className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Across {valuationStats.totalSkus} SKUs</div>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Low Stock Alerts</span>
          <div className="text-2xl font-bold text-red-500 mt-1">
            {valuationStats.lowStockCount}
          </div>
          <div className="text-[11px] text-red-500 mt-1">Below reorder safety mark</div>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-medium  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Avg Unit Cost</span>
          <div className="text-2xl font-bold text-blue-500 mt-1">
            {'$' + (valuationStats.totalItems ? (valuationStats.totalValue / valuationStats.totalItems).toFixed(2) : '0.00')}
          </div>
          <div className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Weighted asset average</div>
        </div>
      </div>

      {/* Filter and threshold slider */}
      <div className={'flex flex-wrap items-center justify-between gap-4 p-3 rounded-xl border mb-4 text-xs shadow-sm ' + (
        isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
      )}>
        <div className="flex items-center gap-3">
          <span className={isDark ? 'text-slate-400 font-medium' : 'text-slate-600 font-medium'}>Category:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className={'px-2.5 py-1 rounded border focus:outline-none ' + (
              isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-800'
            )}
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className={isDark ? 'text-slate-400 font-medium' : 'text-slate-600 font-medium'}>
            Max Stock Threshold: <strong className="text-blue-500">{filterThreshold}</strong> units
          </span>
          <input
            type="range"
            min="5"
            max="150"
            value={filterThreshold}
            onChange={(e) => setFilterThreshold(Number(e.target.value))}
            className="accent-blue-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Product List */}
      <div className={'flex-1 rounded-xl border overflow-auto shadow-sm ' + (
        isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
      )}>
        <table className="w-full text-left text-xs border-collapse">
          <thead className={'sticky top-0 font-semibold border-b ' + (
            isDark ? 'bg-slate-800/90 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-200'
          )}>
            <tr>
              <th className="py-2.5 px-3">Product Name</th>
              <th className="py-2.5 px-3">SKU</th>
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3">Unit Price</th>
              <th className="py-2.5 px-3">Stock Level</th>
              <th className="py-2.5 px-3">Valuation</th>
              <th className="py-2.5 px-3 text-right">Quick Restock</th>
            </tr>
          </thead>
          <tbody className={'divide-y ' + (isDark ? 'divide-slate-800/60 text-slate-300' : 'divide-slate-200 text-slate-700')}>
            {filtered.map((p) => {
              const qty = Number(p.units_in_stock);
              const price = Number(p.unit_price);
              const safeQty = Number.isFinite(qty) ? qty : 0;
              const safePrice = Number.isFinite(price) ? price : 0;
              const isCritical = safeQty <= (p.reorder_level || 15);
              return (
                <tr key={p.id} className={'transition ' + (isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50')}>
                  <td className={'py-2.5 px-3 font-medium ' + (isDark ? 'text-white' : 'text-slate-900')}>{p.name}</td>
                  <td className={'py-2.5 px-3 font-mono ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>{p.sku}</td>
                  <td className="py-2.5 px-3 text-blue-500 font-medium">{p.category || 'Uncategorized'}</td>
                  <td className={'py-2.5 px-3 font-mono ' + (isDark ? 'text-slate-200' : 'text-slate-700')}>{'$' + safePrice.toFixed(2)}</td>
                  <td className="py-2.5 px-3">
                    <span className={'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold ' + (
                      isCritical ? 'bg-red-500/20 text-red-500 border border-red-500/30' : (isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700')
                    )}>
                      {safeQty}
                      {isCritical && <span className="text-[10px]">⚠️ Low</span>}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-emerald-500 font-semibold">
                    {'$' + (safeQty * safePrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => handleRestock(p, 50)}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded bg-blue-600 hover:bg-blue-500 text-white transition shadow-sm"
                    >
                      +50 Units
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className={'py-8 text-center text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                  No products match the current category and stock threshold filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
`;

export const DEFAULT_EXECUTIVE_PLUGIN_CODE = `import React, { useState, useEffect } from 'react';

export default function ExecutivePulsePlugin({ gaw }) {
  const [metrics, setMetrics] = useState({
    customers: 0,
    orders: 0,
    revenue: 0,
    avgOrder: 0,
    recentOrders: []
  });

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  const loadData = () => {
    try {
      const summary = gaw.db.queryObjects(
        'SELECT (SELECT COUNT(*) FROM customers) as customers, ' +
        '(SELECT COUNT(*) FROM orders) as orders, ' +
        '(SELECT ROUND(SUM(total_amount), 2) FROM orders) as revenue, ' +
        '(SELECT ROUND(AVG(total_amount), 2) FROM orders) as avgOrder'
      )[0] || {};

      const recentOrders = gaw.db.queryObjects(
        'SELECT o.id, c.company_name, o.ship_country, o.total_amount, o.status, o.order_date ' +
        'FROM orders o JOIN customers c ON o.customer_id = c.id ORDER BY o.order_date DESC LIMIT 8'
      );

      setMetrics({
        customers: summary.customers || 0,
        orders: summary.orders || 0,
        revenue: summary.revenue || 0,
        avgOrder: summary.avgOrder || 0,
        recentOrders
      });
    } catch (err) {
      gaw.toast.error('Failed to load executive metrics: ' + err.message);
    }
  };

  useEffect(() => {
    loadData();
    const unsub = gaw.eventBus.on('db_changed', loadData);
    return unsub;
  }, []);

  return (
    <div className={'flex flex-col min-h-full p-6 pb-20 ' + (isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800')}>
      <div className={'flex flex-wrap items-center justify-between gap-4 pb-4 border-b ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
        <div>
          <h1 className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Executive Pulse & Financial Overview</h1>
          <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
            Aggregated business KPIs computed directly from SQLite relational tables.
          </p>
        </div>
        <button
          onClick={() => gaw.navigation.openReport('report_exec_overview')}
          className="px-3.5 py-1.5 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-500 text-white shadow transition"
        >
          View Executive Report
        </button>
      </div>

      <div className="grid grid-cols-1 @[450px]:grid-cols-2 @[750px]:grid-cols-4 gap-4 my-6 cq-stack">
        <div className={'p-4 rounded-xl border shadow-sm ' + (
          isDark
            ? 'bg-gradient-to-br from-blue-900/40 to-slate-800 border-blue-500/20'
            : 'bg-gradient-to-br from-blue-50 to-white border-blue-200'
        )}>
          <span className="text-[11px] font-semibold text-blue-500 ">Gross Revenue</span>
          <div className={'text-3xl font-extrabold mt-1 ' + (isDark ? 'text-white' : 'text-slate-900')}>{'$' + Number(metrics.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <span className={'text-[11px] mt-1 block ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Across {metrics.orders} recorded orders</span>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-semibold  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Total Orders</span>
          <div className={'text-3xl font-extrabold mt-1 ' + (isDark ? 'text-white' : 'text-slate-900')}>{metrics.orders}</div>
          <span className={'text-[11px] mt-1 block ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Completed & in transit</span>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-semibold  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Average Ticket</span>
          <div className="text-3xl font-extrabold text-blue-500 mt-1">{'$' + Number(metrics.avgOrder || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <span className={'text-[11px] mt-1 block ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Per closed order</span>
        </div>
        <div className={'p-4 rounded-xl border shadow-sm ' + (isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200')}>
          <span className={'text-[11px] font-semibold  ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Customer Accounts</span>
          <div className="text-3xl font-extrabold text-emerald-500 mt-1">{metrics.customers}</div>
          <span className={'text-[11px] mt-1 block ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Active global partners</span>
        </div>
      </div>

      <div className={'mt-2 rounded-xl p-5 border shadow-sm ' + (isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-white border-slate-200')}>
        <div className="flex items-center justify-between mb-4">
          <h2 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Recent Real-time Orders</h2>
          <span className={'text-xs font-mono ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>SQLite View</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={'border-b ' + (isDark ? 'text-slate-400 border-slate-800' : 'text-slate-600 border-slate-200')}>
              <tr>
                <th className="py-2 px-3">Order ID</th>
                <th className="py-2 px-3">Customer</th>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Ship Country</th>
                <th className="py-2 px-3">Amount</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className={'divide-y ' + (isDark ? 'divide-slate-800 text-slate-300' : 'divide-slate-200 text-slate-700')}>
              {metrics.recentOrders.map((o) => (
                <tr key={o.id} className={'transition ' + (isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50')}>
                  <td className="py-2.5 px-3 font-mono text-blue-500 font-semibold">{o.id}</td>
                  <td className={'py-2.5 px-3 font-medium ' + (isDark ? 'text-white' : 'text-slate-900')}>{o.company_name}</td>
                  <td className={'py-2.5 px-3 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>{o.order_date}</td>
                  <td className="py-2.5 px-3">{o.ship_country}</td>
                  <td className="py-2.5 px-3 font-mono text-emerald-500 font-semibold">{'$' + Number(o.total_amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 px-3">
                    <span className={'px-2 py-0.5 rounded text-[10px] font-bold border ' + (
                      isDark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300'
                    )}>
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
              {metrics.recentOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className={'py-8 text-center text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                    No recent orders found in the database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_HELLO_WORLD_PLUGIN_CODE = `import React, { useState, useEffect } from 'react';

/**
 * Gawkyy (Generic Application Wrapper) - Hello World Plugin
 * --------------------------------------------------------
 * This simple example demonstrates how to write a dynamic plugin in GAW.
 *
 * Plugins are standard React components with access to the 'gaw' object:
 *  - gaw.db.query(sql, params) -> returns { columns, values }
 *  - gaw.db.queryObjects(sql, params) -> returns an array of JavaScript objects
 *  - gaw.db.run(sql, params) -> executes INSERT, UPDATE, DELETE, CREATE
 *  - gaw.toast.success / error / info / warning -> in-app notifications
 *  - gaw.dialog.confirm / alert / prompt -> interactive dialogs
 *  - gaw.eventBus.on('db_changed', callback) -> listen for database mutations
 *  - gaw.theme -> current visual theme ('vs-dark' or 'vs-light')
 */

export default function HelloWorldPlugin({ gaw }) {
  const [userName, setUserName] = useState('World');
  const [clickCount, setClickCount] = useState(0);
  const [dbGreeting, setDbGreeting] = useState('');
  const [tableCount, setTableCount] = useState(0);

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  // 1. Run a query on the in-browser SQLite database
  const fetchDbGreeting = () => {
    try {
      // Query SQLite directly in WebAssembly
      const result = gaw.db.queryObjects("SELECT 'Hello from SQLite in WebAssembly!' AS message;");
      if (result.length > 0) {
        setDbGreeting(result[0].message);
      }

      // Count user tables
      const tables = gaw.db.queryObjects("SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';");
      setTableCount(tables[0]?.count || 0);
    } catch (err) {
      gaw.toast.error('Query error: ' + err.message);
    }
  };

  useEffect(() => {
    fetchDbGreeting();
  }, []);

  const handleSayHello = () => {
    const nextCount = clickCount + 1;
    setClickCount(nextCount);
    gaw.toast.success('Hello, ' + (userName || 'Friend') + '! (Click #' + nextCount + ')');
  };

  const handleDialogDemo = async () => {
    const ok = await gaw.dialog.confirm('Hello ' + (userName || 'Friend') + '! Do you want to test an interactive dialog?');
    if (ok) {
      gaw.toast.success('You clicked OK in the dialog!');
    } else {
      gaw.toast.info('You cancelled the dialog.');
    }
  };

  return (
    <div className={'p-8 max-w-4xl mx-auto space-y-6 pb-24 ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
      {/* Header Banner */}
      <div className={'border rounded-2xl p-6 shadow-xl backdrop-blur ' + (
        isDark
          ? 'bg-gradient-to-r from-blue-900/60 to-blue-900/60 border-blue-700/50'
          : 'bg-gradient-to-r from-blue-50 to-blue-50 border-blue-200'
      )}>
        <span className={'text-[10px] font-mono tracking-widest px-2 py-0.5 rounded border ' + (
          isDark ? 'text-blue-300 bg-blue-950/80 border-blue-700/50' : 'text-blue-700 bg-blue-100 border-blue-300'
        )}>
          Starter Plugin Guide
        </span>
        <h1 className={'text-2xl font-bold mt-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
          👋 Hello, {userName || 'World'}!
        </h1>
        <p className={'text-xs mt-1 max-w-2xl leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-600')}>
          Welcome to your first GAW plugin! This component is compiled on-the-fly inside your browser
          using Sucrase and runs locally with direct access to your SQLite database.
        </p>
      </div>

      {/* Interactive Controls Card */}
      <div className={'border rounded-xl p-6 space-y-4 shadow-sm ' + (
        isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      )}>
        <h2 className={'text-sm font-bold flex items-center gap-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
          <span>⚡ Interactive Plugin State Demo</span>
        </h2>

        <div className="flex flex-col sm:flex-row gap-3 items-center">
          <div className="flex-1 w-full">
            <label className={'block text-[11px] mb-1 font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
              Enter your name:
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="e.g. Alice"
              className={'w-full px-3 py-2 rounded-lg text-xs focus:outline-none focus:border-blue-500 border ' + (
                isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
              )}
            />
          </div>

          <div className="flex gap-2 w-full sm:w-auto pt-4 sm:pt-0">
            <button
              onClick={handleSayHello}
              className="flex-1 sm:flex-none px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-lg shadow transition active:scale-95"
            >
              Say Hello! ({clickCount})
            </button>
            <button
              onClick={handleDialogDemo}
              className={'flex-1 sm:flex-none px-3 py-2 text-xs rounded-lg border transition ' + (
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
              )}
            >
              Test Dialog
            </button>
          </div>
        </div>
      </div>

      {/* SQLite Live Database Connection Card */}
      <div className={'border rounded-xl p-6 space-y-3 shadow-sm ' + (
        isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      )}>
        <h2 className={'text-sm font-bold flex items-center justify-between ' + (isDark ? 'text-white' : 'text-slate-900')}>
          <span>🗄️ Live SQLite Integration</span>
          <button
            onClick={fetchDbGreeting}
            className="text-[11px] text-blue-500 hover:text-blue-400 font-normal transition"
          >
            Re-run Query
          </button>
        </h2>
        <div className={'p-3 rounded-lg space-y-1 font-mono text-xs border ' + (
          isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
        )}>
          <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Query Output:</p>
          <p className="text-emerald-500 font-semibold">{dbGreeting || 'Querying database...'}</p>
          <p className={'text-[10px] pt-1 ' + (isDark ? 'text-slate-500' : 'text-slate-400')}>
            Database contains {tableCount} active tables.
          </p>
        </div>
      </div>

      {/* Quick Reference Code Explanation */}
      <div className={'border rounded-xl p-5 space-y-2 text-xs ' + (
        isDark ? 'bg-slate-950/60 border-slate-800/80 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
      )}>
        <h3 className={'font-semibold ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>How to edit this plugin:</h3>
        <p>
          Click the three dots <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>(···)</strong> next to "Hello World Starter" in the left sidebar and choose <strong className="text-blue-500">Edit in IDE</strong>. Any changes you make will instantly hot-reload here!
        </p>
      </div>
    </div>
  );
}
`;

export const DEFAULT_DATABASE_MANAGEMENT_PLUGIN_CODE = `import React, { useState, useEffect } from 'react';
import {
  Database,
  Terminal,
  Download,
  RotateCcw,
  Table as TableIcon,
  RefreshCw
} from 'lucide-react';

export default function DatabaseManagementPlugin({ gaw }) {
  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';
  const [tables, setTables] = useState(() => {
    try {
      return gaw.db.getSchema() || [];
    } catch {
      return [];
    }
  });

  const [stats, setStats] = useState(() => {
    try {
      const pageCount = gaw.db.query('PRAGMA page_count;').values[0]?.[0] || 0;
      const pageSize = gaw.db.query('PRAGMA page_size;').values[0]?.[0] || 4096;
      const schemaVer = gaw.db.query('PRAGMA schema_version;').values[0]?.[0] || 1;
      return { pageCount, pageSize, schemaVer, totalBytes: pageCount * pageSize };
    } catch {
      return { pageCount: 0, pageSize: 4096, schemaVer: 1, totalBytes: 0 };
    }
  });

  const refreshState = () => {
    try {
      setTables(gaw.db.getSchema() || []);
      const pageCount = gaw.db.query('PRAGMA page_count;').values[0]?.[0] || 0;
      const pageSize = gaw.db.query('PRAGMA page_size;').values[0]?.[0] || 4096;
      const schemaVer = gaw.db.query('PRAGMA schema_version;').values[0]?.[0] || 1;
      setStats({ pageCount, pageSize, schemaVer, totalBytes: pageCount * pageSize });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const unsub = gaw.eventBus?.on('db_changed', () => refreshState());
    return () => {
      if (unsub) unsub();
    };
  }, [gaw.eventBus]);

  const handleResetDefault = async () => {
    const confirmed = await gaw.dialog.confirm(
      'Reset database to Northwind Modern Commerce template? All current data will be replaced.'
    );
    if (!confirmed) return;
    gaw.workspace.loadNorthwindDemo();
    refreshState();
    gaw.toast.success('Loaded Northwind Modern Commerce template.');
  };

  const handleExportBinary = () => {
    gaw.storage.exportDownload();
    gaw.toast.success('Exported SQLite binary file.');
  };

  return (
    <div className={'flex-1 overflow-y-auto p-4 md:p-6 select-text transition-colors ' + (
      isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800'
    )}>
      <div className="max-w-5xl mx-auto space-y-6 pb-20">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={'w-10 h-10 rounded-xl flex items-center justify-center ' + (
              isDark ? 'bg-sky-600/20 text-sky-400 border border-sky-500/30' : 'bg-sky-50 text-sky-700 border border-sky-200'
            )}>
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className={'text-base font-bold ' + (isDark ? 'text-sky-300' : 'text-blue-700')}>
                Database Engine & SQL Management
              </h2>
              <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Embedded SQLite (sql.js WebAssembly) with in-memory execution and zero-latency local queries.
              </p>
            </div>
          </div>

          <button
            onClick={refreshState}
            className={'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-sm transition active:scale-95 ' + (
              isDark ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            )}
            title="Refresh database schema and telemetry"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh State</span>
          </button>
        </div>

        {/* Database Primary Options Grid */}
        <div className="grid grid-cols-1 @[550px]:grid-cols-3 gap-3 cq-stack">
          {/* 1. Open SQL Query Editor */}
          <div className={'p-4 rounded-2xl border flex flex-col justify-between shadow-sm transition hover:scale-[1.01] ' + (
            isDark ? 'bg-slate-950/80 border-slate-800 hover:border-blue-500/50' : 'bg-white border-slate-200 hover:border-blue-300'
          )}>
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
                <Terminal className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">SQL Query Editor</h3>
              <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Execute custom SQL statements, JOINs, aggregations, and DDL queries in Monaco editor.
              </p>
            </div>
            <button
              onClick={() => gaw.navigation.openIDE({ type: 'sql' })}
              className="mt-3 w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Open Query Editor</span>
            </button>
          </div>

          {/* 2. Export Database Binary */}
          <div className={'p-4 rounded-2xl border flex flex-col justify-between shadow-sm transition hover:scale-[1.01] ' + (
            isDark ? 'bg-slate-950/80 border-slate-800 hover:border-emerald-500/50' : 'bg-white border-slate-200 hover:border-emerald-300'
          )}>
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                <Download className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Export SQLite Binary</h3>
              <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Download the raw .db binary file directly to your disk. Opens in DB Browser or standard SQLite tools.
              </p>
            </div>
            <button
              onClick={handleExportBinary}
              className="mt-3 w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .db</span>
            </button>
          </div>

          {/* 3. Reset to Northwind Template */}
          <div className={'p-4 rounded-2xl border flex flex-col justify-between shadow-sm transition hover:scale-[1.01] ' + (
            isDark ? 'bg-slate-950/80 border-slate-800 hover:border-red-500/50' : 'bg-white border-slate-200 hover:border-red-300'
          )}>
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
                <RotateCcw className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Reset Database</h3>
              <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Revert back to the pristine Northwind Modern Commerce sample suite with all initial tables.
              </p>
            </div>
            <button
              onClick={handleResetDefault}
              className={'mt-3 w-full py-2 rounded-xl text-xs font-semibold border transition active:scale-95 flex items-center justify-center gap-1.5 ' + (
                isDark ? 'bg-red-950/40 hover:bg-red-900/60 text-red-300 border-red-800/40' : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
              )}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Database</span>
            </button>
          </div>
        </div>

        {/* Database Telemetry Stats */}
        <div className={'p-4 md:p-5 rounded-2xl border shadow-sm ' + (
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <h3 className={'text-xs font-bold tracking-wider mb-3 ' + (isDark ? 'text-sky-300/90' : 'text-blue-700')}>
            Database Engine Telemetry
          </h3>

          <div className="grid grid-cols-1 @[400px]:grid-cols-2 @[650px]:grid-cols-4 gap-3 text-xs cq-stack">
            <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
              <span className={'block text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Page Count</span>
              <span className="font-mono font-bold text-sm">{stats.pageCount} pages</span>
            </div>
            <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
              <span className={'block text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Page Size</span>
              <span className="font-mono font-bold text-sm">{stats.pageSize} bytes</span>
            </div>
            <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
              <span className={'block text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Total Storage Size</span>
              <span className="font-mono font-bold text-sm">{(stats.totalBytes / 1024).toFixed(1)} KB</span>
            </div>
            <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
              <span className={'block text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Schema Version</span>
              <span className="font-mono font-bold text-sm">v{stats.schemaVer}</span>
            </div>
          </div>
        </div>

        {/* Database Tables Explorer */}
        <div className={'p-4 md:p-5 rounded-2xl border shadow-sm ' + (
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/40">
            <h3 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-sky-300/90' : 'text-blue-700')}>
              Database Tables ({tables.length})
            </h3>
            <button
              onClick={() => gaw.navigation.openIDE({ type: 'sql' })}
              className="text-xs text-blue-400 hover:text-blue-300 underline font-medium"
            >
              + Create Table in SQL
            </button>
          </div>

          <div className="divide-y divide-slate-800/40 pt-1">
            {tables.map((t) => (
              <div
                key={t.name}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5">
                  <TableIcon className="w-4 h-4 text-blue-400 flex-shrink-0" />
                  <div>
                    <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                      {t.name}
                    </span>
                    <span className={'ml-2 text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      ({t.columns.length} columns)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    onClick={() => gaw.navigation.navigate('/table/' + t.name)}
                    className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium text-[11px] shadow transition active:scale-95"
                  >
                    View Grid
                  </button>
                  <button
                    onClick={() => gaw.navigation.openIDE({ type: 'table', name: t.name })}
                    className={'px-2.5 py-1 rounded border text-[11px] font-medium transition active:scale-95 ' + (
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    )}
                  >
                    Edit Schema
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SQLite Engine Diagnostics */}
        <div className={'p-4 md:p-5 rounded-2xl border shadow-sm space-y-3 ' + (
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/40">
            <h3 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-sky-300/90' : 'text-blue-700')}>
              SQLite Engine Diagnostics
            </h3>
            <span className="text-[10px] font-mono text-emerald-400">PRAGMA Inspector</span>
          </div>
          <div className={'grid grid-cols-1 @[500px]:grid-cols-2 gap-3 text-xs p-3.5 rounded-xl border font-mono cq-stack ' + (
            isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          )}>
            <div>
              <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>Database Name: </span>
              <span className={'font-bold ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
                {gaw.storage?.getMetadata?.()?.fileName || 'sqlite.db'}
              </span>
            </div>
            <div>
              <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>Schema Version: </span>
              <span className={'font-bold ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
                {stats.schemaVer}
              </span>
            </div>
            <div>
              <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>Page Count: </span>
              <span className={'font-bold ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
                {stats.pageCount}
              </span>
            </div>
            <div>
              <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>Page Size: </span>
              <span className={'font-bold ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
                {stats.pageSize} bytes
              </span>
            </div>
            <div className="sm:col-span-2 pt-1 border-t border-slate-800/40 flex items-center justify-between">
              <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Total File Footprint:</span>
              <span className="text-emerald-500 font-bold text-sm">{(stats.totalBytes / 1024).toFixed(1)} KB</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_CLOCKIE_H2_PLUGIN_CODE = `import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Cloud,
  HardDrive,
  Save,
  FolderOpen,
  FolderPlus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Radio,
  Database,
  ChevronRight,
  ArrowUp,
  Layers,
  ShieldCheck,
  Plug,
  Unplug,
  FileSearch
} from 'lucide-react';

// Shared helper to determine whether a Clockie H2 tree entry represents a folder/directory
const isH2FolderNode = (node) => {
  if (!node || typeof node !== 'object') return false;
  const types = [node.type, node.itemType, node.kind, node.entryType]
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim().toLowerCase());
  if (types.some((t) => t === 'folder' || t === 'directory' || t === 'dir')) return true;
  if (node.isFolder === true || node.isDirectory === true || node.isDir === true) return true;
  if (String(node.mimeType || '').trim().toLowerCase() === 'application/vnd.google-apps.folder') return true;
  const isExplicitFile = types.includes('file') || node.isFile === true;
  if (!isExplicitFile && ((Boolean(node.folderId) && !node.fileId) || Array.isArray(node.children))) return true;
  return false;
};

export default function ClockieH2Plugin({ gaw }) {
  const [bridgeState, setBridgeState] = useState(() => gaw.bridge.getState());
  const [storageMeta, setStorageMeta] = useState(() => gaw.storage.getMetadata());
  // Honour any drive provider requested via IDE File -> Open Drive -> (pCloud / Google Drive / Dropbox / Local)
  const [selectedProvider, setSelectedProvider] = useState(() => {
    const pending = gaw?.clockieH2PendingProvider;
    return pending && ['pcloud', 'gdrive', 'dropbox', 'local'].includes(pending) ? pending : 'pcloud';
  });
  const explicitProviderRef = useRef(
    Boolean(gaw?.clockieH2PendingProvider && ['pcloud', 'gdrive', 'dropbox', 'local'].includes(gaw.clockieH2PendingProvider))
  );
  // Sequence counter prevents stale async folder responses from overwriting newer selections
  const loadSeqRef = useRef(0);
  const [currentPath, setCurrentPath] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState(undefined);
  const [pathStack, setPathStack] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loadingFolder, setLoadingFolder] = useState(false);
  const [folderError, setFolderError] = useState(null);

  useEffect(() => {
    if (gaw?.clockieH2PendingProvider) {
      gaw.clockieH2PendingProvider = null;
    }
  }, [gaw]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isCheckingStat, setIsCheckingStat] = useState(false);
  const [statSummary, setStatSummary] = useState(null);
  const [saveAsName, setSaveAsName] = useState('');
  const [saveAsOverwrite, setSaveAsOverwrite] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  useEffect(() => {
    const unsubBridge = gaw.bridge.subscribe((st) => {
      setBridgeState(st);
    });
    const unsubStorage = gaw.storage.onStatusChange((meta) => {
      setStorageMeta(meta);
    });
    return () => {
      unsubBridge();
      unsubStorage();
    };
  }, []);

  // Default Save As filename to the active DB name
  useEffect(() => {
    if (!saveAsName && storageMeta.fileName) {
      setSaveAsName(storageMeta.fileName);
    }
  }, [storageMeta.fileName]);

  const providers = [
    { id: 'pcloud', label: 'pCloud' },
    { id: 'gdrive', label: 'Google Drive' },
    { id: 'dropbox', label: 'Dropbox' },
    { id: 'local', label: 'Local Drive' }
  ];

  const formatProvider = (p) => {
    if (p === 'pcloud') return 'pCloud';
    if (p === 'gdrive') return 'Google Drive';
    if (p === 'dropbox') return 'Dropbox';
    if (p === 'local') return 'Local Drive';
    return p || 'Clockie H2';
  };

  const formatWatchQuality = (q) => {
    if (q === 'cloud-push') return 'Cloud Longpoll Push';
    if (q === 'cloud-poll') return 'Cloud Diff Watcher (4s)';
    if (q === 'native') return 'Live Native Observer';
    if (q === 'local-poll') return 'Local Stat Watcher (3s)';
    return 'Observing';
  };

  const isConnected = bridgeState.status === 'connected';
  const activeFile = bridgeState.activeFile;

  // Auto-select the first connected drive once the bridge connects (unless user explicitly chose a drive via File -> Open Drive)
  useEffect(() => {
    if (!isConnected) return;
    if (explicitProviderRef.current) return;
    const drives = bridgeState.drives || {};
    if (activeFile?.provider && drives[activeFile.provider]?.connected) {
      setSelectedProvider(activeFile.provider);
      return;
    }
    if (!drives[selectedProvider]?.connected) {
      const firstReady = providers.find((p) => drives[p.id]?.connected);
      if (firstReady) {
        setSelectedProvider(firstReady.id);
      }
    }
  }, [isConnected, bridgeState.drives]);

  const loadFolder = useCallback(async (provider, basePath, baseFolderId) => {
    if (!isConnected) return;
    const reqSeq = ++loadSeqRef.current;
    setLoadingFolder(true);
    setFolderError(null);
    try {
      const res = await gaw.bridge.listFolder({
        provider,
        driveRoot: true,
        basePath: basePath || '',
        baseFolderId: baseFolderId || undefined,
        maxDepth: 1
      });
      if (reqSeq !== loadSeqRef.current) return;
      const rawChildren = Array.isArray(res?.nodes)
        ? res.nodes
        : Array.isArray(res?.tree?.children)
        ? res.tree.children
        : Array.isArray(res?.children)
        ? res.children
        : Array.isArray(res?.entries)
        ? res.entries
        : Array.isArray(res?.items)
        ? res.items
        : [];

      const sorted = [...rawChildren].sort((a, b) => {
        const aIsDir = isH2FolderNode(a);
        const bIsDir = isH2FolderNode(b);
        if (aIsDir !== bIsDir) return aIsDir ? -1 : 1;
        return (a.name || '').localeCompare(b.name || '');
      });
      setEntries(sorted);
    } catch (err) {
      if (reqSeq !== loadSeqRef.current) return;
      setEntries([]);
      setFolderError(err?.message || 'Unable to list folder contents.');
    } finally {
      if (reqSeq === loadSeqRef.current) {
        setLoadingFolder(false);
      }
    }
  }, [isConnected]);

  useEffect(() => {
    if (isConnected) {
      loadFolder(selectedProvider, currentPath, currentFolderId);
    } else {
      setEntries([]);
    }
  }, [isConnected, selectedProvider, currentPath, currentFolderId, loadFolder]);

  const handleSelectProvider = useCallback((provId) => {
    explicitProviderRef.current = true;
    setSelectedProvider(provId);
    setCurrentPath('');
    setCurrentFolderId(undefined);
    setPathStack([]);
    setFolderError(null);
  }, []);

  // Listen for IDE File -> Open Drive -> (pCloud / Google Drive / Dropbox / Local) selection events
  useEffect(() => {
    const unsub = gaw.eventBus?.on('clockie_h2_select_provider', (provId) => {
      if (provId && ['pcloud', 'gdrive', 'dropbox', 'local'].includes(provId)) {
        gaw.clockieH2PendingProvider = null;
        handleSelectProvider(provId);
      }
    });
    return () => { if (unsub) unsub(); };
  }, [gaw, handleSelectProvider]);

  const handleEnterFolder = (node) => {
    const nextPath = node.relativePath || (currentPath ? currentPath + '/' + node.name : node.name);
    setPathStack((prev) => [...prev, { path: currentPath, folderId: currentFolderId, label: node.name }]);
    setCurrentPath(nextPath);
    setCurrentFolderId(node.folderId || node.id || undefined);
  };

  const handleGoUp = () => {
    if (pathStack.length === 0) return;
    const prevItem = pathStack[pathStack.length - 1];
    setPathStack((prev) => prev.slice(0, -1));
    setCurrentPath(prevItem.path || '');
    setCurrentFolderId(prevItem.folderId);
  };

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      const ok = await gaw.bridge.reconnect();
      if (ok) {
        gaw.toast.success('Connected to Clockie H2 Bridge v1.6.');
      } else {
        gaw.toast.warning(gaw.bridge.getState().error || 'Clockie H2 extension did not respond.');
      }
    } catch (err) {
      gaw.toast.error('Clockie H2 connection failed: ' + (err?.message || String(err)));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    const confirmed = await gaw.dialog.confirm('Disconnect from Clockie H2 Bridge and stop live file observation?');
    if (!confirmed) return;
    await gaw.bridge.disconnect();
    gaw.toast.info('Disconnected from Clockie H2 Bridge.');
  };

  const handleOpenDatabase = async (node) => {
    const relPath = node.relativePath || (currentPath ? currentPath + '/' + node.name : node.name);
    const confirmed = await gaw.dialog.confirm(
      'Open "' + node.name + '" from ' + formatProvider(selectedProvider) + '? This will switch the active database.'
    );
    if (!confirmed) return;

    try {
      await gaw.bridge.openDatabase({
        provider: selectedProvider,
        relativePath: relPath,
        driveRoot: true,
        fileId: node.fileId || node.id,
        name: node.name
      });
    } catch (err) {
      gaw.toast.error('Failed to open database: ' + (err?.message || String(err)));
    }
  };

  const handleSaveNow = async () => {
    if (!activeFile) {
      gaw.toast.warning('No Clockie H2 file is bound yet. Use Save As below to save into a drive.');
      return;
    }
    setIsSaving(true);
    try {
      await gaw.bridge.saveDatabase();
    } catch (err) {
      gaw.toast.error('Save failed: ' + (err?.message || String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAs = async () => {
    const trimmed = (saveAsName || '').trim();
    if (!trimmed) {
      gaw.toast.warning('Please enter a file name to save.');
      return;
    }
    const cleanFile = /\\.(db|sqlite|sqlite3)$/i.test(trimmed) ? trimmed : trimmed + '.sqlite';
    const fullPath = currentPath ? currentPath.replace(/\\/+$/, '') + '/' + cleanFile : cleanFile;
    setIsSaving(true);
    try {
      await gaw.bridge.saveDatabaseAs({
        provider: selectedProvider,
        relativePath: fullPath,
        driveRoot: true,
        overwrite: saveAsOverwrite
      });
      await loadFolder(selectedProvider, currentPath, currentFolderId);
    } catch (err) {
      if (err?.reasonCode === 'CONFLICT') {
        gaw.toast.warning('A file named "' + cleanFile + '" already exists here. Tick "Overwrite existing file" or choose another name.');
      } else {
        gaw.toast.error('Save As failed: ' + (err?.message || String(err)));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    try {
      await gaw.bridge.createFolder({
        provider: selectedProvider,
        driveRoot: true,
        parentRelativePath: currentPath || '',
        parentFolderId: currentFolderId,
        folderName: name
      });
      setNewFolderName('');
      setShowNewFolderInput(false);
      gaw.toast.success('Created folder "' + name + '".');
      await loadFolder(selectedProvider, currentPath, currentFolderId);
    } catch (err) {
      gaw.toast.error('Failed to create folder: ' + (err?.message || String(err)));
    }
  };

  const handleCheckRemoteStat = async () => {
    if (!activeFile) return;
    setIsCheckingStat(true);
    setStatSummary(null);
    try {
      const stat = await gaw.bridge.statFile({
        provider: activeFile.provider,
        driveRoot: activeFile.driveRoot,
        relativePath: activeFile.relativePath,
        fileId: activeFile.fileId
      });
      if (!stat.exists) {
        setStatSummary('Remote file no longer exists on ' + formatProvider(activeFile.provider) + '.');
        gaw.toast.warning('Remote file was not found.');
      } else if (stat.revision && activeFile.revision && stat.revision === activeFile.revision) {
        setStatSummary('Remote matches local revision (' + String(stat.revision).slice(0, 12) + '…).');
        gaw.toast.success('Remote file is up to date.');
      } else {
        setStatSummary('Remote revision differs (' + (stat.revision ? String(stat.revision).slice(0, 12) + '…' : 'updated') + ', ' + ((stat.sizeBytes || 0) / 1024).toFixed(1) + ' KB).');
        gaw.toast.info('Remote file has a newer revision.');
      }
    } catch (err) {
      gaw.toast.error('Stat check failed: ' + (err?.message || String(err)));
    } finally {
      setIsCheckingStat(false);
    }
  };

  const handleToggleAutoSave = (enabled) => {
    gaw.bridge.setAutoSaveEnabled(enabled);
    gaw.toast.info('Clockie H2 auto-save on edit ' + (enabled ? 'enabled (2.5s debounce).' : 'disabled (manual Ctrl+S).'));
  };

  return (
    <div className={'p-6 max-w-6xl mx-auto space-y-6 pb-28 select-text ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
      {/* Top Banner */}
      <div className={'flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl shadow-lg border ' + (
        isDark
          ? 'bg-gradient-to-r from-blue-950/75 to-slate-900 border-blue-800/50'
          : 'bg-gradient-to-r from-blue-50 to-sky-50 border-blue-200'
      )}>
        <div className="flex items-center gap-3.5">
          <div className={'w-12 h-12 rounded-xl flex items-center justify-center ' + (
            isDark ? 'bg-blue-600/30 border border-blue-500/40 text-blue-300' : 'bg-blue-100 border border-blue-300 text-blue-700'
          )}>
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Clockie H2 Drives</h1>
              {isConnected ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Bridge v1.6 Connected
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-600/15 border border-red-500/40 text-red-400 inline-flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {bridgeState.status === 'connecting' ? 'Connecting...' : 'Extension Offline'}
                </span>
              )}
              {isConnected && bridgeState.accessMode === 'readonly' && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-600/15 border border-red-500/40 text-red-400">
                  Read-Only Session
                </span>
              )}
            </div>
            <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-300' : 'text-slate-600')}>
              Open, observe in real time, and clash-free save SQLite databases across pCloud, Google Drive, Dropbox, and Local Drive.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleConnect}
            disabled={isConnecting}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition active:scale-95 cursor-pointer"
          >
            {isConnecting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
            <span>{isConnected ? 'Reconnect' : 'Connect Extension'}</span>
          </button>
          {isConnected && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-500/40 bg-red-600/10 hover:bg-red-600/20 text-red-400 text-xs font-semibold transition active:scale-95 cursor-pointer"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>Disconnect</span>
            </button>
          )}
        </div>
      </div>

      {/* Offline / Refused Guidance */}
      {!isConnected && (
        <div className={'p-4 rounded-xl border text-xs space-y-2 ' + (
          isDark ? 'bg-slate-950/80 border-red-800/50 text-slate-300' : 'bg-red-50/70 border-red-200 text-slate-700'
        )}>
          <div className="flex items-center gap-2 font-semibold text-red-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{bridgeState.error || 'Clockie H2 Chrome Extension (v1.6) is not currently connected.'}</span>
          </div>
          <p className="leading-relaxed">
            Ensure the Clockie H2 extension is installed and enabled in Chrome with Bridge Protocol v1.6 active, then click <strong>Connect Extension</strong>.
            On browsers without Clockie H2 (such as mobile browsers), use{' '}
            <button
              type="button"
              onClick={() => gaw.navigation.openPlugin('plugin_local_storage')}
              className="text-blue-400 underline font-semibold cursor-pointer"
            >
              Local File Storage
            </button>{' '}
            to open or export databases directly.
          </p>
        </div>
      )}

      {/* Active Observed Database + Auto-Save Card */}
      <div className="grid grid-cols-1 @[760px]:grid-cols-2 gap-5 cq-stack">
        {/* Active Observed Database */}
        <div className={'p-5 rounded-xl border space-y-4 ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={'text-sm font-bold flex items-center gap-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
              <Database className="w-4 h-4 text-blue-500" />
              <span>Active Clockie H2 Database</span>
            </h2>
            {activeFile?.observationId && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600/15 border border-emerald-500/40 text-emerald-400">
                <Radio className="w-3 h-3 animate-pulse" />
                <span>{formatWatchQuality(activeFile.watchQuality)}</span>
              </span>
            )}
          </div>

          {activeFile ? (
            <>
              <div className="space-y-2 text-xs">
                <div className={'flex justify-between items-center py-1 border-b ' + (isDark ? 'border-slate-800/80' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Drive Provider:</span>
                  <span className="font-semibold text-blue-400">{formatProvider(activeFile.provider)}</span>
                </div>
                <div className={'flex justify-between items-center py-1 border-b gap-2 ' + (isDark ? 'border-slate-800/80' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Path:</span>
                  <span className={'font-mono truncate ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>{activeFile.relativePath}</span>
                </div>
                <div className={'flex justify-between items-center py-1 border-b ' + (isDark ? 'border-slate-800/80' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Revision Token:</span>
                  <span className={'font-mono text-[11px] ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                    {activeFile.revision ? String(activeFile.revision).slice(0, 18) : 'Pending first save'}
                  </span>
                </div>
                <div className={'flex justify-between items-center py-1 border-b ' + (isDark ? 'border-slate-800/80' : 'border-slate-100')}>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Last Synced:</span>
                  <span className="font-mono text-emerald-400">
                    {bridgeState.lastSyncTime ? new Date(bridgeState.lastSyncTime).toLocaleTimeString() : 'Just opened'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Local Status:</span>
                  <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                    storageMeta.syncStatus === 'conflict'
                      ? 'bg-red-600/15 text-red-400 border-red-500/40'
                      : storageMeta.hasUserModifications
                      ? 'bg-blue-600/15 text-blue-400 border-blue-500/40'
                      : 'bg-emerald-600/15 text-emerald-400 border-emerald-500/40'
                  )}>
                    {storageMeta.syncStatus === 'conflict'
                      ? 'Conflict Pending'
                      : storageMeta.hasUserModifications
                      ? 'Unsaved Edits'
                      : 'Synchronized'}
                  </span>
                </div>
              </div>

              {statSummary && (
                <div className={'p-2.5 rounded-lg border text-[11px] ' + (
                  isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                )}>
                  {statSummary}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveNow}
                  disabled={isSaving || !isConnected || bridgeState.accessMode === 'readonly'}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition active:scale-95 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCheckRemoteStat}
                  disabled={isCheckingStat || !isConnected}
                  className={'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition active:scale-95 cursor-pointer ' + (
                    isDark ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  )}
                  title="Run lightweight H2_STAT_FILE_REQ without downloading the database"
                >
                  <FileSearch className={'w-3.5 h-3.5 ' + (isCheckingStat ? 'animate-pulse' : '')} />
                  <span>{isCheckingStat ? 'Checking...' : 'Check Remote Stat'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className={'p-5 rounded-xl border border-dashed text-xs text-center space-y-2 ' + (
              isDark ? 'border-slate-800 text-slate-400' : 'border-slate-300 text-slate-600'
            )}>
              <Database className="w-7 h-7 mx-auto opacity-50" />
              <p>No Clockie H2 database file is bound to this workspace yet.</p>
              <p className="text-[11px]">Open an existing SQLite file from the Multi-Drive Browser below, or use Save As to store the current database.</p>
            </div>
          )}
        </div>

        {/* Live Observation & Auto-Save Policy */}
        <div className={'p-5 rounded-xl border space-y-4 ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <h2 className={'text-sm font-bold flex items-center gap-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Live Observation & Save Policy</span>
          </h2>

          <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
            Whenever a database is opened from Clockie H2, Gawkyy automatically subscribes to real-time file change pushes and uses optimistic concurrency (<code className="font-mono">expectedRevision</code>) on every save to prevent silent overwrites.
          </p>

          <label className={'flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer ' + (
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
          )}>
            <div>
              <p className={'text-xs font-semibold ' + (isDark ? 'text-white' : 'text-slate-900')}>Auto-Save on Edit (2.5s debounce)</p>
              <p className={'text-[11px] mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                When enabled, local database edits automatically save to Clockie H2 shortly after you pause editing. Leave off for manual Ctrl+S saves.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(bridgeState.autoSaveEnabled)}
              onChange={(e) => handleToggleAutoSave(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-600 focus:ring-0 cursor-pointer flex-shrink-0"
            />
          </label>

          <div className={'p-3 rounded-xl border text-[11px] space-y-1 ' + (
            isDark ? 'bg-blue-950/25 border-blue-800/40 text-blue-200' : 'bg-blue-50 border-blue-200 text-blue-900'
          )}>
            <p className="font-semibold">Incoming External Updates:</p>
            <p>
              If another tab or device updates the file while you have no unsaved edits, Gawkyy reloads it immediately. If you also have local edits, Gawkyy attempts automatic table/row reconciliation and opens the Conflict Resolver only if a merge cannot be resolved automatically.
            </p>
          </div>
        </div>
      </div>

      {/* Multi-Drive Browser & Save As */}
      <div className={'p-5 rounded-xl border space-y-4 ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
        {/* Drive Selector Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {providers.map((prov) => {
              const driveInfo = bridgeState.drives?.[prov.id];
              const isDriveReady = Boolean(driveInfo?.connected);
              const isSelected = selectedProvider === prov.id;
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => handleSelectProvider(prov.id)}
                  className={'px-3.5 py-2 rounded-lg text-xs font-semibold border transition flex items-center gap-2 cursor-pointer ' + (
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                      : isDark
                      ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                  )}
                >
                  {prov.id === 'local' ? <HardDrive className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
                  <span>{prov.label}</span>
                  <span className={'w-2 h-2 rounded-full ' + (isDriveReady ? 'bg-emerald-400' : 'bg-slate-500')} />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewFolderInput((v) => !v)}
              disabled={!isConnected || bridgeState.accessMode === 'readonly'}
              className={'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-40 ' + (
                isDark ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              )}
            >
              <FolderPlus className="w-3.5 h-3.5 text-emerald-500" />
              <span>New Folder</span>
            </button>
            <button
              type="button"
              onClick={() => loadFolder(selectedProvider, currentPath, currentFolderId)}
              disabled={!isConnected || loadingFolder}
              className={'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-40 ' + (
                isDark ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              )}
            >
              <RefreshCw className={'w-3.5 h-3.5 ' + (loadingFolder ? 'animate-spin' : '')} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Breadcrumb Path Bar */}
        <div className={'flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ' + (
          isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
        )}>
          <div className="flex items-center gap-1.5 font-mono min-w-0">
            <span className="font-semibold text-blue-400">{formatProvider(selectedProvider)}</span>
            <ChevronRight className="w-3.5 h-3.5 opacity-50" />
            <span className="truncate">{currentPath ? '/' + currentPath : '/ (Drive Root)'}</span>
          </div>
          {pathStack.length > 0 && (
            <button
              type="button"
              onClick={handleGoUp}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600/15 hover:bg-blue-600/25 text-blue-400 text-[11px] font-semibold cursor-pointer"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Up One Level</span>
            </button>
          )}
        </div>

        {/* Inline New Folder Creator */}
        {showNewFolderInput && (
          <div className={'flex flex-wrap items-center gap-2 p-3 rounded-lg border ' + (
            isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-300'
          )}>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="New folder name..."
              className={'flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:border-blue-500 ' + (
                isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              )}
            />
            <button
              type="button"
              onClick={handleCreateFolder}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => { setShowNewFolderInput(false); setNewFolderName(''); }}
              className={'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ' + (
                isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-700'
              )}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Folder Listing */}
        {!isConnected ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Connect to Clockie H2 above to browse folders and SQLite databases.
          </div>
        ) : folderError ? (
          <div className="p-5 rounded-xl border border-red-500/40 bg-red-600/10 text-xs text-red-400">
            {folderError}
          </div>
        ) : loadingFolder ? (
          <div className="p-8 text-center text-xs text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-400 mb-2" />
            <span>Loading {formatProvider(selectedProvider)} folder...</span>
          </div>
        ) : entries.length === 0 ? (
          <div className={'p-8 text-center text-xs rounded-xl border border-dashed ' + (
            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-300 text-slate-500'
          )}>
            This folder is empty. Save your current database here using the Save As bar below.
          </div>
        ) : (
          <div className={'divide-y rounded-xl border overflow-hidden ' + (
            isDark ? 'divide-slate-800/80 border-slate-800' : 'divide-slate-200 border-slate-200'
          )}>
            {entries.map((node, idx) => {
              const isDir = isH2FolderNode(node);
              const isSqlite = !isDir && /\\.(db|sqlite|sqlite3)$/i.test(node.name || '');
              return (
                <div
                  key={node.relativePath || node.id || idx}
                  className={'px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs transition ' + (
                    isDark ? 'hover:bg-slate-900/70' : 'hover:bg-slate-50'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isDir ? (
                      <FolderOpen className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    ) : isSqlite ? (
                      <Database className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    ) : (
                      <Layers className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      {isDir ? (
                        <button
                          type="button"
                          onClick={() => handleEnterFolder(node)}
                          className={'font-semibold hover:underline text-left truncate block cursor-pointer ' + (
                            isDark ? 'text-blue-300' : 'text-blue-700'
                          )}
                        >
                          {node.name}
                        </button>
                      ) : (
                        <span className={'font-medium truncate block ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                          {node.name}
                        </span>
                      )}
                      {!isDir && (node.sizeBytes !== undefined || node.size !== undefined) && (
                        <span className="text-[11px] font-mono text-slate-400">
                          {(((node.sizeBytes ?? node.size) || 0) / 1024).toFixed(1)} KB
                        </span>
                      )}
                    </div>
                  </div>

                  {isDir ? (
                    <button
                      type="button"
                      onClick={() => handleEnterFolder(node)}
                      className={'px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ' + (
                        isDark ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200' : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                      )}
                    >
                      Open Folder
                    </button>
                  ) : isSqlite ? (
                    <button
                      type="button"
                      onClick={() => handleOpenDatabase(node)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shadow-sm transition active:scale-95 cursor-pointer"
                    >
                      Open Database
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">Other file</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Save Current Database As into Current Folder */}
        <div className={'p-4 rounded-xl border space-y-2.5 ' + (
          isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
        )}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={'text-xs font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
              Save Active Database into {formatProvider(selectedProvider)} ({currentPath ? '/' + currentPath : '/'})
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsOverwrite}
                onChange={(e) => setSaveAsOverwrite(e.target.checked)}
                className="rounded text-blue-600 cursor-pointer"
              />
              <span>Overwrite if file already exists</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={saveAsName}
              onChange={(e) => setSaveAsName(e.target.value)}
              placeholder="my_app.sqlite"
              className={'flex-1 min-w-[200px] px-3 py-2 rounded-lg border text-xs font-mono focus:outline-none focus:border-blue-500 ' + (
                isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              )}
            />
            <button
              type="button"
              onClick={handleSaveAs}
              disabled={!isConnected || isSaving || bridgeState.accessMode === 'readonly'}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition active:scale-95 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save As Here'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_LOCAL_STORAGE_PLUGIN_CODE = `import React, { useState, useEffect } from 'react';
import {
  HardDrive,
  Save,
  FolderOpen,
  Download,
  Database,
  Cloud,
  Layers,
  FileCheck,
  ShieldCheck
} from 'lucide-react';

export default function LocalStoragePlugin({ gaw }) {
  const [meta, setMeta] = useState(gaw.storage.getMetadata());
  const [isSaving, setIsSaving] = useState(false);
  const [tableCount, setTableCount] = useState(0);

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  useEffect(() => {
    const refreshTableCount = () => {
      try {
        const res = gaw.db.queryObjects("SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';");
        setTableCount(res[0]?.count || 0);
      } catch (e) {}
    };

    const unsubStorage = gaw.storage.onStatusChange((newMeta) => {
      setMeta(newMeta);
    });
    const unsubDb = gaw.eventBus?.on('db_changed', refreshTableCount);
    refreshTableCount();

    return () => {
      unsubStorage();
      if (unsubDb) unsubDb();
    };
  }, [gaw.eventBus]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const ok = await gaw.storage.save();
      if (ok) {
        gaw.toast.success('Saved database changes to local file.');
      }
    } catch (err) {
      gaw.toast.error('Save failed: ' + (err?.message || String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAs = async () => {
    try {
      const ok = await gaw.storage.saveAs();
      if (ok) {
        gaw.toast.success('Saved new database copy to local disk.');
      }
    } catch (err) {
      gaw.toast.error('Save As failed: ' + (err?.message || String(err)));
    }
  };

  const handleOpenFile = async () => {
    try {
      const ok = await gaw.storage.openFile();
      if (ok) {
        gaw.workspace?.setSidebarOpen?.(true);
        gaw.toast.success('Opened local database file.');
      }
    } catch (err) {
      gaw.toast.error('Failed to open file: ' + (err?.message || String(err)));
    }
  };

  const handleExportDownload = () => {
    gaw.storage.exportDownload();
    gaw.toast.success('Exported and downloaded SQLite binary file.');
  };

  const lastSavedFormatted = meta.lastSavedAt
    ? new Date(meta.lastSavedAt).toLocaleString()
    : 'Not yet saved in this session';

  return (
    <div className={'p-6 max-w-5xl mx-auto space-y-6 pb-28 select-text ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
      {/* Top Banner */}
      <div className={'flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl shadow-xl backdrop-blur border ' + (
        isDark
          ? 'bg-gradient-to-r from-emerald-950/70 to-slate-900 border-emerald-800/50'
          : 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200'
      )}>
        <div className="flex items-center gap-3.5">
          <div className={'w-12 h-12 rounded-xl flex items-center justify-center ' + (
            isDark ? 'bg-emerald-600/30 border border-emerald-500/40 text-emerald-400' : 'bg-emerald-100 border border-emerald-300 text-emerald-600'
          )}>
            <HardDrive className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Local File Storage</h1>
              {meta.hasFileHandle ? (
                <span className={'px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 border ' + (
                  isDark ? 'bg-emerald-950 border-emerald-700/60 text-emerald-400' : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                )}>
                  <FileCheck className="w-3 h-3" /> Disk Handle Attached
                </span>
              ) : (
                <span className={'px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 border ' + (
                  isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-200 border-slate-300 text-slate-700'
                )}>
                  Session Only
                </span>
              )}
            </div>
            <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-300' : 'text-slate-600')}>
              Standalone manual Open, Save, Save As, and Export for local .sqlite/.db files without background polling.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenFile}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Open Local Database...</span>
        </button>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 @[650px]:grid-cols-2 gap-5 cq-stack">
        {/* Card 1: Local File Status & Manual Actions */}
        <div className={'p-5 rounded-xl space-y-4 border ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <h2 className={'text-sm font-bold flex items-center gap-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
            <Database className="w-4 h-4 text-emerald-500" />
            <span>Active Local Database</span>
          </h2>

          <div className="space-y-2.5 text-xs">
            <div className={'flex flex-wrap justify-between items-center gap-1 py-1 border-b ' + (isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-100 text-slate-500')}>
              <span>File Name:</span>
              <span className={'font-mono font-semibold ' + (isDark ? 'text-white' : 'text-slate-900')}>{meta.fileName}</span>
            </div>
            <div className={'flex flex-wrap justify-between items-center gap-1 py-1 border-b ' + (isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-100 text-slate-500')}>
              <span>File Size:</span>
              <span className={'font-mono ' + (isDark ? 'text-slate-200' : 'text-slate-700')}>{(meta.fileSize / 1024).toFixed(1)} KB</span>
            </div>
            <div className={'flex flex-wrap justify-between items-center gap-1 py-1 border-b ' + (isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-100 text-slate-500')}>
              <span>Active Tables:</span>
              <span className={'font-mono ' + (isDark ? 'text-slate-200' : 'text-slate-700')}>{tableCount} tables</span>
            </div>
            <div className={'flex flex-wrap justify-between items-center gap-1 py-1 border-b ' + (isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-100 text-slate-500')}>
              <span>Last Saved to Disk:</span>
              <span className="font-mono text-emerald-500">{lastSavedFormatted}</span>
            </div>
            <div className={'flex flex-wrap justify-between items-center gap-1 py-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
              <span>Local State:</span>
              <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                meta.hasUserModifications
                  ? isDark ? 'bg-blue-950 text-blue-300 border-blue-800' : 'bg-blue-50 text-blue-700 border-blue-300'
                  : isDark ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-emerald-100 text-emerald-800 border-emerald-300'
              )}>
                {meta.hasUserModifications ? 'Modified' : 'Unchanged'}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer"
              title="Save active database to disk with pre-save modification safety check"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAs}
              className={'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-xs border transition active:scale-95 cursor-pointer ' + (
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 shadow-sm'
              )}
              title="Save a copy of the database to disk under a new name"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Save as...</span>
            </button>
            <button
              type="button"
              onClick={handleExportDownload}
              className={'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-xs border transition active:scale-95 cursor-pointer ' + (
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 shadow-sm'
              )}
              title="Download raw .db binary file directly"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .db</span>
            </button>
          </div>
        </div>

        {/* Card 2: Pre-Save Safety Check & Clockie H2 Bridge Pointer */}
        <div className={'p-5 rounded-xl space-y-4 border flex flex-col justify-between ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <div className="space-y-3">
            <h2 className={'text-sm font-bold flex items-center gap-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              <span>How Standalone Local Storage Works</span>
            </h2>
            <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
              Standalone Local Storage uses manual Open and Save with zero background polling timers. Right before writing, Gawkyy checks whether the file on disk changed since you last opened or saved it and opens the Conflict Resolver if an external edit is detected.
            </p>
            <div className={'p-3.5 rounded-xl border space-y-2 text-xs ' + (
              isDark ? 'bg-blue-950/30 border-blue-800/50 text-blue-200' : 'bg-blue-50 border-blue-200 text-blue-900'
            )}>
              <div className="flex items-center gap-2 font-semibold">
                <Cloud className="w-4 h-4 text-blue-400 flex-shrink-0" />
                <span>Need Real-Time File Observation or Cloud Drives?</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Use <strong>Clockie H2 Drives</strong> (Bridge v1.6) for live file change pushes, automatic session recovery, optimistic concurrency, and seamless access to pCloud, Google Drive, Dropbox, and Local Drive.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => gaw.navigation.openPlugin('plugin_clockie_h2')}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow transition active:scale-95 cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span>Open Clockie H2 Drives</span>
          </button>
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_HELP_PLUGIN_CODE = `import React, { useState, useEffect, useRef } from 'react';
import {
  HelpCircle,
  Sparkles,
  Download,
  Smartphone,
  Keyboard,
  Cloud,
  ExternalLink,
  Code2,
  Database,
  BookOpen,
  Cpu,
  Layers,
  Terminal,
  FileCode,
  CheckCircle2,
  FileSpreadsheet,
  BarChart3,
  Github,
  Info,
  HardDrive,
  Copy,
  Check,
  Zap,
  Globe,
  Lightbulb,
  Workflow
} from 'lucide-react';

export default function HelpPlugin({ gaw }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef(null);
  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  const sampleBoilerplate = [
    "import React, { useState, useEffect } from 'react';",
    "import { Database, Sparkles, RefreshCw } from 'lucide-react';",
    "",
    "export default function MyCustomPlugin({ gaw }) {",
    "  const [rows, setRows] = useState([]);",
    "  const [loading, setLoading] = useState(false);",
    "",
    "  const loadData = () => {",
    "    try {",
    "      setLoading(true);",
    "      // Query SQLite database objects",
    "      const result = gaw.db.queryObjects('SELECT * FROM t_gaw_ext_settings LIMIT 20;');",
    "      setRows(result || []);",
    "      gaw.toast.success('Loaded ' + (result?.length || 0) + ' records from SQLite!');",
    "    } catch (err) {",
    "      gaw.toast.error('Query error: ' + (err.message || String(err)));",
    "    } finally {",
    "      setLoading(false);",
    "    }",
    "  };",
    "",
    "  useEffect(() => {",
    "    loadData();",
    "  }, []);",
    "",
    "  return (",
    '    <div className="p-6 max-w-4xl mx-auto space-y-4">',
    '      <div className="flex items-center justify-between p-4 rounded-xl border bg-slate-900 border-slate-800">',
    '        <h2 className="text-base font-bold text-white flex items-center gap-2">',
    '          <Sparkles className="w-5 h-5 text-blue-400" />',
    '          <span>My Custom SQLite Plugin</span>',
    '        </h2>',
    '        <button',
    '          onClick={loadData}',
    '          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"',
    '        >',
    "          <RefreshCw className={'w-3.5 h-3.5 ' + (loading ? 'animate-spin' : '')} />",
    '          <span>Refresh</span>',
    '        </button>',
    '      </div>',
    '',
    '      <div className="border rounded-xl p-4 bg-slate-950/70 border-slate-800 text-xs text-slate-300 font-mono">',
    '        <pre>{JSON.stringify(rows, null, 2)}</pre>',
    '      </div>',
    '    </div>',
    '  );',
    '}'
  ].join(String.fromCharCode(10));

  const sampleReportSql1 = [
    'SELECT',
    '  c.name AS category_name,',
    '  COUNT(p.id) AS product_count,',
    '  SUM(p.units_in_stock) AS total_inventory,',
    '  ROUND(SUM(p.units_in_stock * p.unit_price), 2) AS gross_inventory_value,',
    '  ROUND(AVG(p.unit_price), 2) AS avg_unit_price',
    'FROM categories c',
    'JOIN products p ON p.category_id = c.id',
    'GROUP BY c.id, c.name',
    'ORDER BY gross_inventory_value DESC;'
  ].join(String.fromCharCode(10));

  const sampleReportSql2 = [
    'SELECT',
    '  c.company_name,',
    '  c.country,',
    '  COUNT(o.id) AS total_orders,',
    '  ROUND(SUM(o.total_amount), 2) AS lifetime_value,',
    '  ROUND(AVG(o.total_amount), 2) AS avg_order_value,',
    '  MAX(o.order_date) AS last_purchase_date',
    'FROM customers c',
    'LEFT JOIN orders o ON o.customer_id = c.id',
    'GROUP BY c.id',
    'ORDER BY lifetime_value DESC',
    'LIMIT 25;'
  ].join(String.fromCharCode(10));

  const sampleReportSql3 = [
    'SELECT',
    '  id,',
    '  name,',
    '  version,',
    "  CASE WHEN enabled = 1 THEN 'Active' ELSE 'Disabled' END AS status,",
    '  menu_category,',
    '  route,',
    '  created_at',
    'FROM t_gaw_ext_plugins',
    'ORDER BY menu_category, name;'
  ].join(String.fromCharCode(10));

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyCode = () => {
    if (!navigator.clipboard?.writeText) {
      gaw.toast.warning('Clipboard API is unavailable in this browser context.');
      return;
    }
    navigator.clipboard
      .writeText(sampleBoilerplate)
      .then(() => {
        setCopiedCode(true);
        gaw.toast.success('Plugin boilerplate copied to clipboard!');
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedCode(false), 2000);
      })
      .catch(() => {
        gaw.toast.error('Failed to copy boilerplate to clipboard.');
      });
  };

  const technologies = [
    {
      name: 'TypeScript',
      badge: 'Language',
      url: 'https://www.typescriptlang.org/',
      desc: 'Strongly typed superset of JavaScript providing compile-time type safety, intellisense, and high reliability across the application core.',
      icon: Code2,
    },
    {
      name: 'React 19',
      badge: 'UI Framework',
      url: 'https://react.dev/',
      desc: 'Declarative component architecture powering interactive workspaces, reactive data streams, and client-side plugin hosts.',
      icon: Zap,
    },
    {
      name: 'SQLite',
      badge: 'Database Engine',
      url: 'https://www.sqlite.org/',
      desc: 'The world database engine: self-contained, transactional SQL database engine. Stores your schema, records, settings, and plugins in a single binary file.',
      icon: Database,
    },
    {
      name: 'sql.js (WebAssembly SQLite)',
      badge: 'Wasm Runtime',
      url: 'https://sql.js.org/',
      desc: 'Official WebAssembly port of SQLite compiled using Emscripten, enabling full native SQL execution entirely inside client browser memory with zero server dependencies.',
      icon: Cpu,
    },
    {
      name: 'Clockie H2 Bridge v1.6',
      badge: 'Multi-Drive Sync',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage',
      desc: 'Extension bridge connecting Gawkyy and user apps to pCloud, Google Drive, Dropbox, and Local Drive with prerender-safe startup, MV3 session persistence, automatic session recovery, live file/folder observation, and clash-free expectedRevision saves.',
      icon: Cloud,
    },
    {
      name: 'Progressive Web App (PWA)',
      badge: 'Web Standard',
      url: 'https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps',
      desc: 'Enables 100% offline functionality, service worker asset precaching, background sync, and native installation on Windows, macOS, iPadOS, iOS, and Android.',
      icon: Smartphone,
    },
    {
      name: 'File System Access API',
      badge: 'Web Standard',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API',
      desc: 'Modern web API granting ongoing read-write access to local disk SQLite files without persistent write locks, allowing concurrent access and background synchronization.',
      icon: HardDrive,
    },
    {
      name: 'HTML5 Standards',
      badge: 'Web Standard',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTML',
      desc: 'Modern semantic structure, drag-and-drop file readers, IndexedDB storage containers, and binary ArrayBuffer processing.',
      icon: Globe,
    },
    {
      name: 'CSS3 & Tailwind CSS',
      badge: 'Styling',
      url: 'https://tailwindcss.com/',
      secondaryUrl: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
      secondaryLabel: 'MDN CSS3',
      desc: 'Utility-first styling framework delivering high-density enterprise layouts, dark/light themes, and responsive design across desktop and mobile.',
      icon: Layers,
    },
    {
      name: 'JavaScript (ES2022+)',
      badge: 'Runtime',
      url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
      desc: 'Modern asynchronous JavaScript including async/await, BroadcastChannel cross-tab synchronization, and binary Uint8Array streams.',
      icon: Terminal,
    },
    {
      name: 'Monaco Editor (Internal IDE)',
      badge: 'Code Editor',
      url: 'https://microsoft.github.io/monaco-editor/',
      desc: 'The professional code editor that powers Visual Studio Code, integrated into Gawkyy with TypeScript syntax highlighting, intellisense, and code folding.',
      icon: FileCode,
    },
    {
      name: 'Sucrase TSX Transpiler',
      badge: 'Compiler',
      url: 'https://sucrase.io/',
      desc: 'Blazing fast in-browser TypeScript and JSX compiler transforming live plugin code into executable JavaScript in milliseconds.',
      icon: Sparkles,
    },
    {
      name: 'Lucide React Icons',
      badge: 'Iconography',
      url: 'https://lucide.dev/',
      desc: 'Consistent, clean, customizable SVG icon library with hundreds of icons available directly to plugins and host components.',
      icon: CheckCircle2,
    },
    {
      name: 'Vite & Rollup',
      badge: 'Build Tool',
      url: 'https://vitejs.dev/',
      desc: 'Next-generation frontend tooling providing instant server start, optimized production bundles, and PWA workbox service worker compilation.',
      icon: Zap,
    },
    {
      name: 'Spreadsheet Studio Calculation Engine',
      badge: 'Core Feature',
      desc: 'In-memory multi-sheet reactive calculation grid supporting formulas (=SUM, =AVERAGE, =MIN, =MAX, =COUNT, =IF, math operations), cell coordinate mapping (A1:Z100), CSV export, and live SQL query synchronization.',
      icon: FileSpreadsheet,
    },
    {
      name: 'Visual Report Generator and Designer',
      badge: 'Core Feature',
      desc: 'Reactive SQL aggregation and publication reporting engine supporting KPI scorecards, multi-column summary tables, custom SQL projections, charts, and print/PDF formatting.',
      icon: BarChart3,
    },
    {
      name: 'Google AI Studio',
      badge: 'Build Environment',
      url: 'https://aistudio.google.com/',
      desc: 'Gawkyy was conceived, architected, and engineered with Google AI Studio. This application project is public on AI Studio so developers worldwide can clone, inspect, prompt, and extend it directly!',
      icon: Sparkles,
    },
    {
      name: 'GitHub Open Source Repository',
      badge: 'Source Code',
      url: 'https://github.com/davidgma/generic-application-wrapper',
      desc: 'The official public open-source repository for Gawkyy. Explore the codebase, report issues, submit pull requests, and contribute to the project.',
      icon: Github,
    },
  ];

  return (
    <div className={'flex-1 overflow-y-auto p-4 md:p-6 select-text transition-colors ' + (
      isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800'
    )}>
      <div className="max-w-5xl mx-auto space-y-6 pb-28">
        {/* Top Header Card */}
        <div className={'p-5 rounded-2xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ' + (
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className="flex items-center gap-3.5">
            <div className={'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ' + (
              isDark ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' : 'bg-blue-50 text-blue-700 border border-blue-200'
            )}>
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                  Help, Technologies & Documentation
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Core Plugin
                </span>
              </div>
              <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Comprehensive manual, technology reference with official sources, plugin development guide, and application walkthrough.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <a
              href="https://github.com/davidgma/generic-application-wrapper"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 shadow transition active:scale-95"
            >
              <Github className="w-3.5 h-3.5" />
              <span>GitHub Repo</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>
            <a
              href="https://aistudio.google.com/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Studio</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className={'flex items-center gap-2.5 border-b pb-3 text-xs overflow-x-auto ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
          {[
            { id: 'overview', label: 'Overview & Tools', icon: Info },
            { id: 'tech', label: 'Technology Stack (' + technologies.length + ')', icon: Cpu },
            { id: 'plugins', label: 'Plugin Developer Guide', icon: Code2 },
            { id: 'guide', label: 'Application User Guide', icon: BookOpen },
          ].map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={'flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition border-2 whitespace-nowrap active:scale-95 cursor-pointer ' + (
                activeTab === tab.id
                  ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                  : isDark
                  ? 'bg-slate-800/90 text-slate-200 border-slate-700 hover:bg-slate-700 hover:border-slate-600 hover:text-white'
                  : 'bg-slate-200/90 text-slate-800 border-slate-300 hover:bg-slate-300 hover:border-slate-400 hover:text-black'
              )}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: Overview & Quick Tools */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Primary Action Cards: AI Spec Generator + PWA Installation */}
            <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-4 cq-stack">
              {/* 1. AI Spec and API Reference */}
              <div className={'p-5 rounded-2xl border flex flex-col justify-between shadow-sm transition hover:scale-[1.005] ' + (
                isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
              )}>
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>AI Spec and API Reference</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-sky-300 border border-blue-500/30">
                        Prompt and Docs
                      </span>
                    </h3>
                    <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      Generate schema-aware AI prompts, browse live Gawkyy API type definitions (gaw.d.ts), and inspect the available runtime stack (package.json).
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (gaw.navigation.openAI) {
                      gaw.navigation.openAI();
                    } else {
                      gaw.toast.info('Opening AI Spec and API Reference from main menu...');
                    }
                  }}
                  className="mt-4 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open AI Spec and API Reference</span>
                </button>
              </div>

              {/* 2. Install App as PWA */}
              <div className={'p-5 rounded-2xl border flex flex-col justify-between shadow-sm transition hover:scale-[1.005] ' + (
                isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
              )}>
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Install Gawkyy as PWA</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        100% Offline Ready
                      </span>
                    </h3>
                    <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      Install Gawkyy on your PC, Mac, iPad, iPhone, or Android device as a standalone desktop app.
                      Once installed, it operates with zero internet requirement and direct access to your local SQLite file system.
                    </p>
                  </div>
                </div>
                <div className={'mt-4 p-2.5 rounded-xl border flex items-center justify-between gap-2 ' + (
                  isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50 border-slate-200'
                )}>
                  <span className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>PWA Desktop / Mobile Standalone</span>
                  <button
                    onClick={() => gaw.toast.info('Click the browser install icon in the URL bar, or choose "Install Gawkyy" from browser settings.')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install Instructions</span>
                  </button>
                </div>
              </div>
            </div>

            {/* About Gawkyy Card */}
            <div className={'p-5 rounded-2xl border shadow-sm ' + (
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
            )}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <img
                  src="/gawkyy-cat-256x256.png"
                  alt="Gawkyy Mascot"
                  className="w-16 h-16 rounded-2xl object-cover shadow-md ring-2 ring-sky-400/40 flex-shrink-0"
                />
                <div className="space-y-1">
                  <h3 className={'text-base font-bold flex items-center gap-2 ' + (isDark ? 'text-sky-300' : 'text-blue-700')}>
                    <span>Gawkyy — Generic Application Wrapper</span>
                    <span className={'text-xs px-2 py-0.5 rounded-full border font-mono font-normal ' + (
                      isDark ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300'
                    )}>
                      v1.58
                    </span>
                  </h3>
                  <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                    A web-native, offline-first portable application platform and MS Access successor. Built on client-side WebAssembly SQLite,
                    in-browser Sucrase TSX compilation, reactive Excel-compatible spreadsheets, and automated 4-way conflict reconciliation.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-mono text-blue-400">
                    <span>• sql.js WebAssembly SQLite</span>
                    <span>• Sucrase Fast TSX Compiler</span>
                    <span>• Clockie H2 Bridge v1.6</span>
                    <span>• PWA File System Access API</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Keyboard Shortcuts Reference */}
            <div className={'p-5 rounded-2xl border shadow-sm ' + (
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
            )}>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/40">
                <div className="flex items-center gap-2">
                  <Keyboard className="w-4 h-4 text-blue-400" />
                  <h3 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-sky-300/90' : 'text-blue-700')}>
                    IDE Mode Keyboard Shortcuts Reference
                  </h3>
                </div>
                <span className={'text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                  App Mode keeps only native Cut / Copy / Paste + Ctrl+Shift+F
                </span>
              </div>

              <div className="grid grid-cols-1 @[450px]:grid-cols-2 gap-2.5 pt-3 text-xs cq-stack">
                {[
                  ['Alt+F / E / B / V / G / R / L / H', 'Open Main Menu (then Arrows / Enter / follow-on key)'],
                  ['Alt+N C / Q / T / V / R', 'New Component, Query, Table, View, or Report'],
                  ['Alt+T N / C / A / U', 'New Tab, Close Tab, Close All, Undo Close Tab'],
                  ['Alt+O O', 'Open File & Workspace Manager'],
                  ['Alt+O P / G / D / L', 'Open Drive (pCloud, Google Drive, Dropbox, Local)'],
                  ['Ctrl+S', 'Save Active Tab'],
                  ['Alt+Shift+S / Alt+A', 'Save As… / Save All Tabs'],
                  ['Alt+E I / Alt+E P', 'Invert Selection / Preferences'],
                  ['Alt+B I', 'Bridge: Show Interactions Log'],
                  ['Alt+V R / S / C', 'Refresh View / System Shortcuts / Custom Shortcuts'],
                  ['Alt+H A', 'About Gawkyy IDE'],
                  ['Ctrl+Shift+F / Ctrl+Shift+K', 'Switch to App Mode / Toggle Code & Live View'],
                  ['Ctrl+Enter / Shift+Alt+F', 'Run Query or Test Component / Format with Prettier'],
                ].map(([shortcut, desc], idx) => (
                  <div
                    key={idx}
                    className={'p-2.5 rounded-xl border flex items-center justify-between gap-3 ' + (
                      isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    )}
                  >
                    <span className={'text-[11px] ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>{desc}</span>
                    <kbd className={'px-2 py-1 rounded font-mono text-[10px] font-bold border flex-shrink-0 ' + (
                      isDark ? 'bg-black/40 text-sky-300 border-white/10' : 'bg-slate-200 text-blue-900 border-slate-300'
                    )}>
                      {shortcut}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>

            {/* Cloud Sync Quick Link */}
            <div className={'p-5 rounded-2xl border shadow-sm flex items-center justify-between gap-4 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
            )}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-600/20 text-sky-400 border border-sky-500/30 flex items-center justify-center flex-shrink-0">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Clockie H2 Multi-Drive Bridge</h3>
                  <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Open, observe in real time, and clash-free save SQLite databases across pCloud, Google Drive, Dropbox, and Local Drive using Clockie H2 Bridge v1.6.
                  </p>
                </div>
              </div>
              <button
                onClick={() => gaw.navigation.openPlugin('plugin_clockie_h2')}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
              >
                <span>Open Clockie H2 Drives</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: Technology Stack & Official References */}
        {activeTab === 'tech' && (
          <div className="space-y-4">
            <div className={'p-4 rounded-xl border ' + (isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-800')}>
              <p className="text-xs leading-relaxed">
                Gawkyy is built with open web standards and proven open-source technologies. Below is the complete catalog of core libraries,
                database engines, compilers, and APIs powering the platform, along with direct links to official documentation.
              </p>
            </div>

            <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-3.5 cq-stack">
              {technologies.map((t, idx) => (
                <div
                  key={idx}
                  className={'p-4 rounded-2xl border flex flex-col justify-between transition hover:border-blue-500/50 shadow-sm ' + (
                    isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={'w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ' + (
                          isDark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-50 text-blue-700'
                        )}>
                          <t.icon className="w-4 h-4" />
                        </div>
                        <h4 className={'text-xs font-bold truncate ' + (isDark ? 'text-white' : 'text-slate-900')}>
                          {t.name}
                        </h4>
                      </div>
                      <span className={'px-2 py-0.5 rounded-full text-[10px] font-semibold border flex-shrink-0 ' + (
                        isDark ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-800 border-slate-300'
                      )}>
                        {t.badge}
                      </span>
                    </div>

                    <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      {t.desc}
                    </p>
                  </div>

                  <div className={'flex items-center gap-2 pt-3 mt-2 border-t ' + (isDark ? 'border-slate-800/40' : 'border-slate-200')}>
                    {t.url && (
                      <a
                        href={t.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 transition"
                      >
                        <span>Official Docs</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {t.secondaryUrl && (
                      <>
                        <span className={isDark ? 'text-slate-600' : 'text-slate-400'}>•</span>
                        <a
                          href={t.secondaryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 transition"
                        >
                          <span>{t.secondaryLabel || 'Secondary Link'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Plugin Developer Guide */}
        {activeTab === 'plugins' && (
          <div className="space-y-6">
            {/* Intro Card */}
            <div className={'p-5 rounded-2xl border space-y-2 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-800'
            )}>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <Code2 className="w-5 h-5" />
                <h3 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Plugin Architecture & Execution Model</h3>
              </div>
              <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                In Gawkyy, plugins are first-class applications stored directly inside the SQLite database in the <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-blue-300 bg-slate-900' : 'text-blue-800 bg-slate-100 border border-slate-200')}>t_gaw_ext_plugins</code> (or legacy <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-blue-300 bg-slate-900' : 'text-blue-800 bg-slate-100 border border-slate-200')}>t_gaw_plugins</code>) table.
                Each plugin is written in React (TSX) and receives the global <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-sky-300 bg-slate-900' : 'text-sky-800 bg-slate-100 border border-slate-200')}>gaw</code> context object.
                Plugins are dynamically compiled client-side in milliseconds via Sucrase, hot-reloaded automatically, and isolated inside React Error Boundaries (Plugin Safe Mode).
              </p>
            </div>

            {/* Boilerplate Section */}
            <div className={'p-5 rounded-2xl border space-y-3 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
            )}>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-blue-400' : 'text-blue-700')}>Starter Plugin Boilerplate</h4>
                  <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>Copy and paste this standard template into the Internal Monaco IDE:</p>
                </div>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-400 overflow-x-auto max-h-72">
                <pre>{sampleBoilerplate}</pre>
              </div>
            </div>

            {/* gaw Context API Reference Table */}
            <div className={'p-5 rounded-2xl border space-y-4 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
            )}>
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-white' : 'text-slate-900')}>
                  The <code className={'font-mono ' + (isDark ? 'text-blue-400' : 'text-blue-700')}>gaw</code> Context API Reference
                </h4>
              </div>

              <div className={'divide-y text-xs ' + (isDark ? 'divide-slate-800/60' : 'divide-slate-200')}>
                {[
                  ['gaw.db.query(sql, params)', 'Executes a SQL query and returns { columns: string[], values: any[][] }.'],
                  ['gaw.db.queryObjects(sql, params)', 'Executes SQL and returns typed array of JavaScript objects [ { id: 1, ... } ].'],
                  ['gaw.db.run(sql, params) / gaw.db.exec(sql)', 'Executes parameterized DML or multi-statement DDL/DML SQL scripts and notifies subscribers of mutations.'],
                  ['gaw.db.getTables()', 'Returns array of user table names in the active SQLite database.'],
                  ['gaw.db.getSchema()', 'Returns detailed table column metadata, primary keys, and types.'],
                  ['gaw.toast.success(msg) / .error / .warning / .info', 'Displays floating non-blocking notification alerts.'],
                  ['gaw.dialog.confirm(message)', 'Prompts user with asynchronous confirm modal returning Promise<boolean>.'],
                  ['gaw.dialog.prompt(message, defaultVal)', 'Prompts user for input returning Promise<string | null>.'],
                  ['gaw.navigation.navigate(route)', 'Switches views (e.g. "view", "database", "ide", "spreadsheet", "plugin:id").'],
                  ['gaw.navigation.openSpreadsheet(data, name)', 'Pushes dataset directly into Spreadsheet Studio workbook tab.'],
                  ['gaw.navigation.openIDE(tab)', 'Opens the Internal Monaco IDE focused on a specific plugin or query.'],
                  ['gaw.navigation.openAI()', 'Opens AI Spec and API Reference (Prompt Builder, gaw.d.ts API types, and Runtime Stack).'],
                  ['gaw.reference.getApiVersion() / .getGawTypesDeclaration() / .getRuntimePackageInfo()', 'Returns the gaw.d.ts API version, live TypeScript declarations, and runtime stack metadata.'],
                  ['gaw.eventBus.on(event, cb) / .emit(event, ...args)', 'Decoupled pub/sub event bus for plugin-to-plugin real-time events.'],
                  ['gaw.storage.save() / .saveAs()', 'Manual local disk save with pre-save timestamp conflict guard.'],
                  ['gaw.bridge.pickFile() / .pickSaveFile()', 'Reusable Clockie H2 cloud file browser and save destination modals returning Promise<H2PickedFile | null> or Promise<H2PickedSaveTarget | null>.'],
                  ['gaw.bridge.readFile() / .readBinaryFile() / .saveFile() / .observeFile()', 'Clockie H2 Bridge v1.6 multi-drive read, clash-free save, live observation, and auto-recovering sessions.'],
                  ['gaw.apiVersion / gaw.theme', 'Semantic component API contract version (e.g. "1.0.2") and current theme ("vs-dark" | "vs-light").'],
                ].map(([api, desc], i) => (
                  <div key={i} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <code className={'font-mono text-[11px] font-semibold ' + (isDark ? 'text-sky-300' : 'text-blue-900')}>{api}</code>
                    <span className={'text-xs sm:text-right max-w-md ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>{desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Step-by-Step Creation Walkthrough */}
            <div className={'p-5 rounded-2xl border space-y-3 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
            )}>
              <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-blue-400' : 'text-blue-700')}>Step-by-Step: Creating a New Plugin</h4>
              <div className="grid grid-cols-1 @[500px]:grid-cols-2 gap-3 text-xs cq-stack">
                <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <div className={'flex items-center gap-2 font-bold ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">1</span>
                    <span>Create Plugin Record</span>
                  </div>
                  <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Click <strong>Add Plugin</strong> in the left sidebar or launch the Plugin Manager. Give it an ID (e.g. <code className={'font-mono font-semibold ' + (isDark ? 'text-blue-300' : 'text-blue-700')}>plugin_analytics</code>) and title.
                  </p>
                </div>

                <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <div className={'flex items-center gap-2 font-bold ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">2</span>
                    <span>Write TSX Component</span>
                  </div>
                  <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Click the three dots <strong>(···)</strong> next to your plugin and choose <strong>Edit in IDE</strong>. Write your standard React component with state, hooks, and SQL calls.
                  </p>
                </div>

                <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <div className={'flex items-center gap-2 font-bold ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">3</span>
                    <span>Hot Reload & Testing</span>
                  </div>
                  <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Press <kbd className={'font-mono font-semibold px-1 py-0.5 rounded text-[10px] ' + (isDark ? 'bg-black/40 text-sky-300 border border-white/10' : 'bg-slate-200 text-slate-800 border border-slate-300')}>Ctrl + S</kbd> to save. The plugin renders live in the right preview canvas. If an error occurs, Plugin Safe Mode isolates it cleanly.
                  </p>
                </div>

                <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <div className={'flex items-center gap-2 font-bold ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">4</span>
                    <span>Export & Share</span>
                  </div>
                  <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Save your database locally or to Clockie H2 Drives (pCloud, Google Drive, Dropbox, Local Drive). Your plugin code travels inside the <code className={'font-mono font-semibold ' + (isDark ? 'text-blue-300' : 'text-blue-700')}>.sqlite</code> binary file to any device running Gawkyy!
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Application User Guide */}
        {activeTab === 'guide' && (
          <div className="space-y-6">
            {/* Feature 1: Database Studio & Table Editor */}
            <div className={'p-5 rounded-2xl border space-y-3 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-900'
            )}>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <Database className="w-5 h-5" />
                <h3 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>1. Database Studio & Table Editor</h3>
              </div>
              <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                Gawkyy provides a comprehensive client-side database management suite running directly on WebAssembly SQLite in browser memory:
              </p>
              <ul className={'list-disc pl-5 space-y-1.5 text-xs ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Visual Schema Inspection</strong>: Inspect column names, SQLite data types (INTEGER, TEXT, REAL, BLOB), PRIMARY KEY constraints, and NOT NULL flags.</li>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Interactive Table Grid</strong>: Fast searchable and paginated grid. Double-click table cells to edit values inline with immediate transactional persistence.</li>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>SQL Console & Scratchpad</strong>: Write and execute arbitrary DDL (CREATE, ALTER, DROP) and DML (INSERT, UPDATE, DELETE) statements with millisecond execution profiling.</li>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Data Export & Import</strong>: Export table records to CSV or JSON with one click, or download the full raw binary <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-blue-300 bg-slate-900' : 'text-blue-800 bg-slate-100 border border-slate-200')}>.sqlite</code> file.</li>
              </ul>
            </div>

            {/* Feature 2: Visual Report Generator and Designer */}
            <div className={'p-6 rounded-2xl border space-y-5 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-900'
            )}>
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                  <BarChart3 className="w-6 h-6" />
                  <div>
                    <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                      2. Visual Report Generator and Designer
                    </h3>
                    <p className={'text-xs ' + (isDark ? 'text-emerald-300/80' : 'text-emerald-800')}>
                      Publication-grade executive reports, KPI scorecards, SVG charts & print-ready PDF export
                    </p>
                  </div>
                </div>
                <span className={'px-2.5 py-1 rounded-full text-[11px] font-semibold ' + (
                  isDark ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                )}>
                  Core Architecture
                </span>
              </div>

              {/* Overview & Mission */}
              <div className="space-y-2">
                <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-emerald-400' : 'text-emerald-800')}>
                  Overview & Design Philosophy
                </h4>
                <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                  The <strong>Visual Report Generator</strong> is Gawkyy's modern successor to Microsoft Access Reports and Crystal Reports.
                  Rather than forcing you to export data into external BI tools or spreadsheets to assemble management summaries, Gawkyy allows you to bind live SQLite SQL queries directly to beautiful, publication-ready executive documents that execute entirely inside your browser.
                </p>
                <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                  Every report is fully reactive: opening a report or clicking <strong>Refresh Data</strong> re-executes the underlying SQL against the active SQLite database in real time.
                  Reports are stored as structured JSON configurations inside the SQLite database itself (<code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>t_gaw_ext_reports</code> / <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>t_gaw_reports</code>), so every visual report travels seamlessly across devices inside your portable <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>.sqlite</code> file.
                </p>
              </div>

              {/* 6 Core Components Breakdown */}
              <div className="space-y-3">
                <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-emerald-400' : 'text-emerald-800')}>
                  The 6 Core Visual Report Elements
                </h4>
                <div className="grid grid-cols-1 @[500px]:grid-cols-2 gap-3 text-xs cq-stack">
                  <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                    <div className={'font-bold flex items-center gap-1.5 ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">1.</span>
                      <span>Corporate Header & Metadata</span>
                    </div>
                    <p className={'text-[11px] leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      Configurable organization branding, report title, subtitle, generation date, reporting period badge (e.g. "Q3 FY2026"), author attribution, and official confidentiality tags.
                    </p>
                  </div>

                  <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                    <div className={'font-bold flex items-center gap-1.5 ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">2.</span>
                      <span>KPI Highlight Scorecards</span>
                    </div>
                    <p className={'text-[11px] leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      Executive summary cards highlighting aggregate metrics with automatic formatting: <strong>currency</strong> ($1,250,000.00), <strong>percent</strong> (18.4%), <strong>number</strong> (4,520), or <strong>text</strong>, plus contextual subtitles.
                    </p>
                  </div>

                  <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                    <div className={'font-bold flex items-center gap-1.5 ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">3.</span>
                      <span>Proportional Vector SVG Charts</span>
                    </div>
                    <p className={'text-[11px] leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      Clean vector bar charts, line graphs, and donut charts. Maps SQL category columns to numeric metric values with custom brand color palettes and proportional distribution bars.
                    </p>
                  </div>

                  <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                    <div className={'font-bold flex items-center gap-1.5 ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">4.</span>
                      <span>Tabular Data Breakdown</span>
                    </div>
                    <p className={'text-[11px] leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      Multi-column breakdown tables. Numeric metrics automatically align right in monospace font for accounting precision; nulls display em-dashes (—); optional total summary rows.
                    </p>
                  </div>

                  <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                    <div className={'font-bold flex items-center gap-1.5 ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">5.</span>
                      <span>Executive Commentary & Audit Notes</span>
                    </div>
                    <p className={'text-[11px] leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      Prominent memo callout block positioned at the conclusion of the report for auditor remarks, qualitative commentary, strategic recommendations, or data provenance disclaimers.
                    </p>
                  </div>

                  <div className={'p-3.5 rounded-xl border space-y-1 ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                    <div className={'font-bold flex items-center gap-1.5 ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">6.</span>
                      <span>Zero-Watermark Print & PDF Engine</span>
                    </div>
                    <p className={'text-[11px] leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                      Click <strong>Print / Save as PDF</strong> to generate print-ready documents. Uses tailored @media print CSS to strip web navigation, headers, and UI controls for formal presentation.
                    </p>
                  </div>
                </div>
              </div>

              {/* Step-by-Step Workflow */}
              <div className="space-y-3">
                <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-emerald-400' : 'text-emerald-800')}>
                  Step-by-Step: Designing a Custom Report
                </h4>
                <ol className={'list-decimal pl-5 space-y-2 text-xs ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                  <li>
                    <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Formulate Your SQL Query</strong>:
                    In the Query Studio or SQL Console, formulate and test your aggregation query. Use descriptive aliases (e.g. <code className="font-mono text-blue-600 dark:text-blue-300">AS total_revenue</code>, <code className="font-mono text-blue-600 dark:text-blue-300">AS units_sold</code>) so columns are intuitive when configuring report widgets.
                  </li>
                  <li>
                    <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Create the Report Entry</strong>:
                    Navigate to <strong>Reports</strong> in the left sidebar and click <strong>Add Report (+)</strong> or select an existing report and click <strong>Customize Report</strong>.
                  </li>
                  <li>
                    <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Bind Data Source & Configure Metadata</strong>:
                    Select your saved query from the dropdown or provide custom SQL. Specify the Report Title, Subtitle, Company Name, and Period text.
                  </li>
                  <li>
                    <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Add KPI Cards & Charts</strong>:
                    Select which numeric column feeds each KPI card and specify formatting (currency, percent, or number). Map category label columns and numerical value columns to generate SVG bar charts with your preferred hex color.
                  </li>
                  <li>
                    <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Save to SQLite & Deliver</strong>:
                    Click <strong>Save Report</strong>. Gawkyy serializes the design directly into <code className="font-mono text-blue-600 dark:text-blue-300">t_gaw_reports</code>. Click <strong>Print / Save as PDF</strong> anytime to produce an executive document.
                  </li>
                </ol>
              </div>

              {/* Detailed Real-World Examples */}
              <div className="space-y-4">
                <h4 className={'text-xs font-bold tracking-wider ' + (isDark ? 'text-emerald-400' : 'text-emerald-800')}>
                  Detailed Examples with SQL & Configurations
                </h4>

                {/* Example 1: Sales & Inventory Valuation */}
                <div className={'p-4 rounded-xl border space-y-2.5 ' + (
                  isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                )}>
                  <div className="flex items-center justify-between">
                    <span className={'text-xs font-bold ' + (isDark ? 'text-emerald-300' : 'text-emerald-900')}>
                      Example 1: Executive Sales & Inventory Valuation Report
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-400 font-mono">Retail / E-Commerce</span>
                  </div>
                  <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Summarizes inventory valuation, product quantities, and average prices across product categories:
                  </p>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto">
                    <pre>{sampleReportSql1}</pre>
                  </div>
                  <div className={'text-xs space-y-1 pt-1 ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                    <div>• <strong>KPI Cards</strong>: Card 1 (<code className="font-mono text-blue-600 dark:text-blue-300">gross_inventory_value</code>, Currency format), Card 2 (<code className="font-mono text-blue-600 dark:text-blue-300">product_count</code>, Number format), Card 3 (<code className="font-mono text-blue-600 dark:text-blue-300">avg_unit_price</code>, Currency format).</div>
                    <div>• <strong>Chart</strong>: Bar Chart with Label: <code className="font-mono text-blue-600 dark:text-blue-300">category_name</code>, Value: <code className="font-mono text-blue-600 dark:text-blue-300">gross_inventory_value</code>, Color: <code className="font-mono text-blue-600 dark:text-blue-300">#2563eb</code>.</div>
                    <div>• <strong>Table</strong>: Renders all columns with total stock counts and monetary values right-aligned.</div>
                  </div>
                </div>

                {/* Example 2: Customer CRM & Order Activity */}
                <div className={'p-4 rounded-xl border space-y-2.5 ' + (
                  isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                )}>
                  <div className="flex items-center justify-between">
                    <span className={'text-xs font-bold ' + (isDark ? 'text-emerald-300' : 'text-emerald-900')}>
                      Example 2: Customer CRM & Account Activity Audit
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-400 font-mono">B2B & Accounts</span>
                  </div>
                  <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Aggregates lifetime order volume, total revenue spent, and recency of purchase per client:
                  </p>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto">
                    <pre>{sampleReportSql2}</pre>
                  </div>
                  <div className={'text-xs space-y-1 pt-1 ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                    <div>• <strong>KPI Cards</strong>: Total Customer Revenue (<code className="font-mono text-blue-600 dark:text-blue-300">lifetime_value</code>), Average Deal Size (<code className="font-mono text-blue-600 dark:text-blue-300">avg_order_value</code>).</div>
                    <div>• <strong>Chart</strong>: Bar Chart displaying Top 10 clients by Lifetime Value with accent color <code className="font-mono text-blue-600 dark:text-blue-300">#0ea5e9</code> (Sky Blue).</div>
                  </div>
                </div>

                {/* Example 3: System Administration & Plugins Audit */}
                <div className={'p-4 rounded-xl border space-y-2.5 ' + (
                  isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                )}>
                  <div className="flex items-center justify-between">
                    <span className={'text-xs font-bold ' + (isDark ? 'text-emerald-300' : 'text-emerald-900')}>
                      Example 3: Dynamic Plugins & Architecture Manifest Report
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-400 font-mono">System Governance</span>
                  </div>
                  <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>
                    Audits all custom TSX plugins stored and executed inside the database schema:
                  </p>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto">
                    <pre>{sampleReportSql3}</pre>
                  </div>
                  <div className={'text-xs space-y-1 pt-1 ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                    <div>• Seeded by default in Gawkyy as <code className="font-mono text-blue-600 dark:text-blue-300">report_plugins_catalog</code> to document extensions and system modules.</div>
                  </div>
                </div>
              </div>

              {/* Best Practices & PDF Tips */}
              <div className={'p-4 rounded-xl border space-y-2 ' + (
                isDark ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-200' : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              )}>
                <h5 className="text-xs font-bold flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-emerald-500" />
                  <span>Executive Reporting & PDF Printing Pro-Tips</span>
                </h5>
                <ul className="list-disc pl-5 space-y-1 text-xs">
                  <li><strong className={isDark ? 'text-white' : 'text-emerald-950'}>Enable Background Graphics</strong>: In the browser print dialog (Ctrl + P / Cmd + P), check the box for <em>"Background graphics"</em> to ensure KPI card shading and chart colors are captured in your exported PDF.</li>
                  <li><strong className={isDark ? 'text-white' : 'text-emerald-950'}>Column Aliasing</strong>: Always assign clean SQL aliases (<code className="font-mono">AS revenue</code>, <code className="font-mono">AS order_count</code>) to avoid raw function names appearing in headers.</li>
                  <li><strong className={isDark ? 'text-white' : 'text-emerald-950'}>Rounding & Formats</strong>: Wrap aggregate numbers in SQLite's <code className="font-mono">ROUND(..., 2)</code> function so currency metrics format cleanly to two decimal places.</li>
                  <li><strong className={isDark ? 'text-white' : 'text-emerald-950'}>Paper Layout</strong>: The report canvas is styled to scale naturally to standard Letter and A4 portrait pages with zero clipping.</li>
                </ul>
              </div>
            </div>

            {/* Feature 3: Spreadsheet Studio */}
            <div className={'p-5 rounded-2xl border space-y-3 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-900'
            )}>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <FileSpreadsheet className="w-5 h-5" />
                <h3 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>3. Spreadsheet Studio (Excel-Compatible Grid)</h3>
              </div>
              <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                A built-in reactive multi-sheet calculation engine for exploratory modeling and data analysis:
              </p>
              <ul className={'list-disc pl-5 space-y-1.5 text-xs ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Formulas & Calculation Engine</strong>: Standard spreadsheet formulas including <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>=SUM(A1:A10)</code>, <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>=AVERAGE(B1:B10)</code>, <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>=COUNT(C1:C10)</code>, <code className={'font-mono px-1 py-0.5 rounded text-[11px] ' + (isDark ? 'text-emerald-300 bg-slate-900' : 'text-emerald-800 bg-slate-100 border border-slate-200')}>=IF(A1&gt;100, "High", "Low")</code>, and arbitrary arithmetic expressions.</li>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Multi-Sheet Workbooks</strong>: Add, rename, switch, and delete sheet tabs within a single session.</li>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>SQL Interoperability</strong>: Push query results from any SQL view directly into a fresh spreadsheet sheet with one click.</li>
                <li><strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>CSV Export</strong>: Download active sheets as clean CSV files for external analysis or sharing.</li>
              </ul>
            </div>

            {/* Feature 4: Clockie H2 Bridge v1.6 & Local File Storage */}
            <div className={'p-5 rounded-2xl border space-y-3 ' + (
              isDark ? 'bg-slate-950/80 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-900'
            )}>
              <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
                <Workflow className="w-5 h-5" />
                <h3 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>4. Clockie H2 Multi-Drive Sync & Conflict Reconciliation</h3>
              </div>
              <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-800')}>
                Gawkyy connects to pCloud, Google Drive, Dropbox, and Local Drive via the Clockie H2 Extension Bridge v1.6 (with prerender-safe activation, MV3 session persistence, real-time file observation, and optimistic concurrency), alongside standalone manual local file open/save:
              </p>
              <div className="space-y-2 text-xs pt-1">
                <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>Live Incoming Updates:</strong>
                  <span className={'ml-1 ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>When another tab or device updates an observed file and you have no unsaved edits, Gawkyy reloads the database automatically.</span>
                </div>
                <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <strong className={isDark ? 'text-emerald-300' : 'text-emerald-800 font-bold'}>Clash-Free Saves & Merging:</strong>
                  <span className={'ml-1 ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>Every save passes expectedRevision; if concurrent edits occur, Gawkyy attempts automatic table/row reconciliation and opens the Conflict Resolver if needed.</span>
                </div>
                <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <strong className={isDark ? 'text-sky-300' : 'text-sky-800 font-bold'}>Condition 3 (External changed, internal unchanged):</strong>
                  <span className={'ml-1 ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>Internal database reloads the external changes automatically to stay continuously up to date.</span>
                </div>
                <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200')}>
                  <strong className={isDark ? 'text-red-300' : 'text-red-800 font-bold'}>Condition 4 (Both changed concurrently):</strong>
                  <span className={'ml-1 ' + (isDark ? 'text-slate-400' : 'text-slate-700')}>Gawkyy runs an automated reconciliation algorithm to merge non-overlapping schema and record additions. If an unresolvable collision occurs, a conflict dialog prompts you to keep internal, reload external, or save as a separate copy.</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
`;

export const DEFAULT_PLUGIN_MANAGER_CODE = `import React, { useState, useEffect, useMemo } from 'react';
import {
  Puzzle,
  Plus,
  Power,
  Trash2,
  Edit3,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  Sparkles,
  Folder,
  Upload,
  Play,
  RefreshCw,
  Eye,
  Shield,
  Tag,
  AlertTriangle,
  User
} from 'lucide-react';

export default function PluginManagerPlugin({ gaw }) {
  const [plugins, setPlugins] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'SYSTEM' | 'USER'
  const [deleteModalPlugin, setDeleteModalPlugin] = useState(null);

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  const loadPlugins = () => {
    try {
      const all = gaw.plugins.getAll();
      setPlugins(all);
    } catch (e) {
      gaw.toast.error('Failed to load plugins: ' + (e.message || String(e)));
    }
  };

  useEffect(() => {
    loadPlugins();
    const unsub = gaw.eventBus.on('db_changed', loadPlugins);
    return unsub;
  }, []);

  const categories = useMemo(() => {
    const set = new Set();
    plugins.forEach((p) => {
      if (p.menu_category) set.add(p.menu_category);
    });
    return Array.from(set).sort();
  }, [plugins]);

  // Complete registry of core Gawkyy system plugin IDs matching host SYSTEM_PLUGIN_IDS
  const ALL_SYSTEM_PLUGIN_IDS = new Set([
    'plugin_clockie_h2',
    'plugin_local_storage',
    'plugin_manager',
    'plugin_file_manager',
    'plugin_database_management',
    'plugin_help',
    'plugin_header_navbar',
    'plugin_components_list',
    'plugin_footer_status',
    'plugin_settings',
    'plugin_shortcuts',
    'plugin_toolbars',
    'plugin_new_component',
    'plugin_debugging',
    'plugin_ai_spec_generator',
    'plugin_spreadsheet_studio',
  ]);

  const isSysPlugin = (p) => {
    return (
      ALL_SYSTEM_PLUGIN_IDS.has(p.id) ||
      Boolean(p.is_system) ||
      Boolean(p.isSystem) ||
      (Boolean(p.menu_category) && p.menu_category.startsWith('System'))
    );
  };

  useEffect(() => {
    if (!deleteModalPlugin) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDeleteModalPlugin(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteModalPlugin]);

  const filteredPlugins = useMemo(() => {
    return plugins.filter((p) => {
      const matchSearch =
        (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.description || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.menu_category || '').toLowerCase().includes(search.toLowerCase());
      const matchCategory = categoryFilter === 'ALL' || p.menu_category === categoryFilter;
      const matchStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'ACTIVE'
          ? p.enabled !== 0
          : p.enabled === 0;
      const isSys = isSysPlugin(p);
      const matchType = typeFilter === 'ALL' ? true : typeFilter === 'SYSTEM' ? isSys : !isSys;
      return matchSearch && matchCategory && matchStatus && matchType;
    });
  }, [plugins, search, categoryFilter, statusFilter, typeFilter]);

  const activeCount = plugins.filter((p) => p.enabled !== 0).length;
  const inactiveCount = plugins.filter((p) => p.enabled === 0).length;

  const getAreaLabel = (area) => {
    switch (area) {
      case 'top': return 'Top';
      case 'left': return 'Left';
      case 'middle': return 'Middle';
      case 'right': return 'Right';
      case 'bottom': return 'Bottom';
      case 'not_shown': return 'Not shown';
      default: return area ? area.charAt(0).toUpperCase() + area.slice(1) : 'Middle';
    }
  };

  const activeAreasMap = useMemo(() => {
    const map = {};
    plugins.forEach((p) => {
      if (p.enabled !== 0) {
        const area = p.target_area || p.targetArea || 'middle';
        if (area !== 'not_shown' && area !== 'none') {
          map[area] = p;
        }
      }
    });
    return map;
  }, [plugins]);

  const handleToggleActive = (plugin) => {
    if (isSysPlugin(plugin)) {
      gaw.toast.warning('Core system plugin "' + plugin.name + '" must remain active to keep the application operational.');
      return;
    }
    const isEnabling = plugin.enabled === 0;
    const targetArea = plugin.target_area || plugin.targetArea || 'middle';

    if (isEnabling && targetArea !== 'not_shown' && targetArea !== 'none') {
      const occupant = activeAreasMap[targetArea];
      if (occupant && occupant.id !== plugin.id) {
        gaw.toast.warning(
          'Cannot activate "' + plugin.name + '": Target area "' + getAreaLabel(targetArea) + '" is currently occupied by active plugin "' + occupant.name + '". Deactivate "' + occupant.name + '" or change area first.'
        );
        return;
      }
    }

    const nextState = isEnabling;
    gaw.plugins.toggleEnabled(plugin.id, nextState);
    loadPlugins();
    gaw.toast.success(
      'Plugin "' + plugin.name + '" is now ' + (nextState ? (targetArea === 'not_shown' ? 'Active (Not shown)' : 'Active in ' + getAreaLabel(targetArea) + ' area') : 'Inactive')
    );
  };

  const handleChangeTargetArea = (plugin, newArea) => {
    const currentArea = plugin.target_area || plugin.targetArea || 'middle';
    if (currentArea === newArea) return;

    const isActive = plugin.enabled !== 0;
    const occupant = (newArea !== 'not_shown' && newArea !== 'none') ? activeAreasMap[newArea] : null;

    if (isActive && occupant && occupant.id !== plugin.id) {
      gaw.toast.warning(
        'Area "' + getAreaLabel(newArea) + '" is already occupied by active plugin "' + occupant.name + '". Deactivate "' + occupant.name + '" first or select a different area.'
      );
      return;
    }

    if (gaw.plugins.setTargetArea) {
      gaw.plugins.setTargetArea(plugin.id, newArea);
    } else if (gaw.plugins.importPlugin) {
      gaw.plugins.importPlugin({ ...plugin, target_area: newArea });
    }
    loadPlugins();
    if (isActive) {
      gaw.toast.success('Moved plugin "' + plugin.name + '" to ' + getAreaLabel(newArea) + (newArea === 'not_shown' ? '' : ' area') + '.');
    } else {
      if (occupant && occupant.id !== plugin.id) {
        gaw.toast.info(
          'Target area for "' + plugin.name + '" set to ' + getAreaLabel(newArea) + '. Note: "' + occupant.name + '" is currently active in this area.'
        );
      } else {
        gaw.toast.success('Target area for "' + plugin.name + '" set to ' + getAreaLabel(newArea) + (newArea === 'not_shown' ? '' : ' area') + '.');
      }
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteModalPlugin) return;
    if (isSysPlugin(deleteModalPlugin)) {
      gaw.toast.warning('Core system plugins cannot be removed.');
      setDeleteModalPlugin(null);
      return;
    }
    const name = deleteModalPlugin.name;
    gaw.plugins.delete(deleteModalPlugin.id);
    setDeleteModalPlugin(null);
    loadPlugins();
    gaw.toast.success('Removed plugin "' + name + '" from application database.');
  };

  const handleDirectImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      gaw.toast.error('Failed to read file "' + file.name + '". Please check file permissions and try again.');
    };
    reader.onload = (event) => {
      try {
        const text = event.target?.result || '';
        const baseName = file.name
          .replace(/\.(tsx|ts|jsx|js|json)$/i, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\b\w/g, (char) => char.toUpperCase());
        const id = 'plugin_' + file.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
        gaw.plugins.importPlugin({
          id,
          name: baseName,
          version: '1.0.0',
          enabled: 1, // Active by default
          icon: 'Puzzle',
          menu_category: 'Custom',
          route: '/' + id,
          description: 'Imported from local file ' + file.name,
          code: text,
        });
        loadPlugins();
        gaw.toast.success('Imported "' + baseName + '" successfully (Active by default)');
      } catch (err) {
        gaw.toast.error('Import failed: ' + (err.message || String(err)));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateBlankPlugin = () => {
    const randomId = Math.floor(100 + Math.random() * 900);
    const id = 'plugin_custom_' + randomId;
    const name = 'New Custom Plugin ' + randomId;
    const blankCode = [
      "import React, { useState } from 'react';",
      "import { Sparkles, Database } from 'lucide-react';",
      "",
      "export default function CustomPlugin({ gaw }) {",
      "  const [tables] = useState(() => gaw.db.getTables());",
      "",
      "  return (",
      '    <div className="p-6 max-w-4xl mx-auto space-y-6 text-slate-100">',
      '      <div className="p-5 bg-slate-950/80 border border-blue-700/50 rounded-2xl shadow-xl">',
      '        <h1 className="text-xl font-bold text-white flex items-center gap-2">',
      '          <Sparkles className="w-5 h-5 text-blue-400" />',
      '          <span>' + name + '</span>',
      '        </h1>',
      '        <p className="text-xs text-slate-300 mt-1">',
      '          Edit this TSX component in the internal Monaco IDE. It has full access to SQLite via gaw.db.',
      '        </p>',
      '      </div>',
      '',
      '      <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl text-xs space-y-2">',
      '        <h3 className="font-semibold text-slate-200">Database Tables ({tables.length}):</h3>',
      '        <div className="flex flex-wrap gap-2">',
      '          {tables.map((t) => (',
      '            <span key={t} className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-blue-300 font-mono">',
      '              {t}',
      '            </span>',
      '          ))}',
      '        </div>',
      '      </div>',
      '    </div>',
      '  );',
      '}'
    ].join(String.fromCharCode(10));

    gaw.plugins.importPlugin({
      id,
      name,
      version: '1.0.0',
      enabled: 1, // Active by default
      icon: 'Puzzle',
      menu_category: 'Custom',
      route: '/' + id,
      description: 'Custom React TSX plugin component',
      code: blankCode,
    });
    loadPlugins();
    gaw.toast.success('Created "' + name + '"! Opening in IDE...');
    gaw.plugins.openInIDE(id, name);
  };

  return (
    <div className={'p-6 max-w-6xl mx-auto space-y-6 pb-28 ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
      {/* Header Banner */}
      <div className={'flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl shadow-xl backdrop-blur border ' + (
        isDark
          ? 'bg-gradient-to-r from-sky-950/70 to-slate-900 border-sky-800/50'
          : 'bg-gradient-to-r from-sky-50 to-slate-50 border-sky-200'
      )}>
        <div className="flex items-center gap-3.5">
          <div className={'w-12 h-12 rounded-xl flex items-center justify-center ' + (
            isDark ? 'bg-sky-600/30 border border-sky-500/40 text-sky-400' : 'bg-sky-100 border border-sky-300 text-sky-600'
          )}>
            <Puzzle className="w-6 h-6" />
          </div>
          <div>
            <h1 className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>React Components Manager</h1>
            <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-300' : 'text-slate-600')}>
              Manage runtime TSX plugins, toggle active/inactive visibility, import from disk or Clockie H2 Drives, and edit code.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Import Plugin File...</span>
            <input
              type="file"
              accept=".tsx,.ts,.jsx,.js,.json"
              className="hidden"
              onChange={handleDirectImportFile}
            />
          </label>
          <button
            onClick={handleCreateBlankPlugin}
            className={'flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold shadow transition active:scale-95 ' + (
              isDark ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-emerald-700/50' : 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-300'
            )}
            title="Create a new blank plugin and edit in IDE"
          >
            <Plus className="w-4 h-4 text-emerald-500" />
            <span>New Blank Plugin</span>
          </button>
          <button
            onClick={() => gaw.plugins.openAddModal()}
            className={'flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold shadow transition active:scale-95 ' + (
              isDark ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-sky-700/50' : 'bg-white hover:bg-sky-50 text-sky-700 border-sky-300'
            )}
            title="Open Guided Import Wizard"
          >
            <Sparkles className="w-4 h-4 text-sky-500" />
            <span>Import Wizard...</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 @[400px]:grid-cols-2 @[650px]:grid-cols-4 gap-3 text-xs cq-stack">
        <div className={'p-3.5 rounded-xl space-y-1 border ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <span className={'text-[11px] font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Total Plugins</span>
          <p className={'text-xl font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>{plugins.length}</p>
        </div>
        <div className={'p-3.5 rounded-xl space-y-1 border ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <span className="text-[11px] text-emerald-500 font-medium">Active Plugins</span>
          <p className="text-xl font-bold text-emerald-500">{activeCount}</p>
        </div>
        <div className={'p-3.5 rounded-xl space-y-1 border ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <span className={'text-[11px] font-medium ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Inactive (Hidden)</span>
          <p className={'text-xl font-bold ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>{inactiveCount}</p>
        </div>
        <div className={'p-3.5 rounded-xl space-y-1 border ' + (isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm')}>
          <span className="text-[11px] text-sky-500 font-medium">Categories</span>
          <p className="text-xl font-bold text-sky-500">{categories.length}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className={'flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl text-xs border ' + (
        isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      )}>
        <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
          <div className="relative w-full">
            <Search className={'w-3.5 h-3.5 absolute left-3 top-2.5 ' + (isDark ? 'text-slate-500' : 'text-slate-400')} />
            <input
              type="text"
              placeholder="Search plugins by name, category, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={'w-full pl-9 pr-3 py-1.5 rounded-lg text-xs focus:outline-none focus:border-sky-500 border ' + (
                isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300 text-slate-900'
              )}
            />
          </div>

          {/* Two toggle icons under search plugins */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTypeFilter((prev) => (prev === 'SYSTEM' ? 'ALL' : 'SYSTEM'))}
              title={typeFilter === 'SYSTEM' ? 'Showing System Plugins only (Click to show all)' : 'Show System Plugins only'}
              className={'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition active:scale-95 cursor-pointer ' + (
                typeFilter === 'SYSTEM'
                  ? 'bg-sky-600 border-sky-500 text-white shadow-sm'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-sky-400 hover:text-sky-300 hover:bg-slate-800'
                  : 'bg-white border-slate-300 text-sky-700 hover:bg-sky-50'
              )}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>System Plugins</span>
            </button>

            <button
              onClick={() => setTypeFilter((prev) => (prev === 'USER' ? 'ALL' : 'USER'))}
              title={typeFilter === 'USER' ? 'Showing User Plugins only (Click to show all)' : 'Show User Plugins only'}
              className={'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition active:scale-95 cursor-pointer ' + (
                typeFilter === 'USER'
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-emerald-400 hover:text-emerald-300 hover:bg-slate-800'
                  : 'bg-white border-slate-300 text-emerald-700 hover:bg-emerald-50'
              )}
            >
              <User className="w-3.5 h-3.5" />
              <span>User Plugins</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Status Filter */}
          <div className={'flex items-center rounded-lg p-0.5 border ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
          )}>
            <button
              onClick={() => setStatusFilter('ALL')}
              className={'px-2.5 py-1 rounded-md text-[11px] font-medium transition ' + (
                statusFilter === 'ALL'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              All
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={'px-2.5 py-1 rounded-md text-[11px] font-medium transition ' + (
                statusFilter === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              Active ({activeCount})
            </button>
            <button
              onClick={() => setStatusFilter('INACTIVE')}
              className={'px-2.5 py-1 rounded-md text-[11px] font-medium transition ' + (
                statusFilter === 'INACTIVE'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              Inactive ({inactiveCount})
            </button>
          </div>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={'px-2.5 py-1.5 rounded-lg text-xs focus:outline-none border ' + (
              isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-800'
            )}
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Plugins Grid */}
      <div className="grid grid-cols-1 @[650px]:grid-cols-2 gap-4 cq-stack">
        {filteredPlugins.map((p) => {
          const isActive = p.enabled !== 0;
          const isSystem = isSysPlugin(p);
          const isProtected = isSystem;
          return (
            <div
              key={p.id}
              className={'p-5 rounded-xl border transition-all flex flex-col justify-between ' + (
                isActive
                  ? isDark
                    ? isSystem
                      ? 'bg-slate-950/80 border-sky-800/60 shadow-md hover:border-sky-500'
                      : 'bg-slate-950/80 border-emerald-800/60 shadow-md hover:border-emerald-500'
                    : isSystem
                    ? 'bg-white border-sky-300 shadow-sm hover:border-sky-400'
                    : 'bg-white border-emerald-300 shadow-sm hover:border-emerald-400'
                  : isDark
                  ? 'bg-slate-950/40 border-slate-800/40 opacity-70'
                  : 'bg-slate-50 border-slate-200 opacity-70'
              )}
            >
              <div className="space-y-3">
                {/* Header: Title, System/User Badge, Category, Toggle */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className={'font-bold text-sm ' + (isDark ? 'text-white' : 'text-slate-900')}>{p.name}</h3>
                      <span className={'text-[10px] font-mono px-1.5 py-0.5 rounded border ' + (
                        isDark ? 'bg-slate-900 border-slate-700 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                      )}>
                        v{p.version || '1.0.0'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className={'inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ' + (
                        isSystem
                          ? isDark ? 'bg-sky-950/80 border-sky-700/60 text-sky-300' : 'bg-sky-50 border-sky-300 text-sky-700'
                          : isDark ? 'bg-emerald-950/80 border-emerald-700/60 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      )}>
                        {isSystem ? <Shield className="w-2.5 h-2.5 text-sky-400" /> : <User className="w-2.5 h-2.5 text-emerald-400" />}
                        <span>{isSystem ? 'System Plugin' : 'User Plugin'}</span>
                      </span>
                      <span className={'inline-block text-[10px] font-medium px-2 py-0.5 rounded-full border ' + (
                        isDark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'
                      )}>
                        {p.menu_category || 'Custom'}
                      </span>
                    </div>
                  </div>

                  {/* Active / Inactive Switch */}
                  <button
                    onClick={() => handleToggleActive(p)}
                    disabled={isProtected}
                    className={'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition ' + (
                      isProtected
                        ? isDark ? 'bg-sky-950/60 border-sky-700/40 text-sky-300 cursor-not-allowed opacity-90' : 'bg-sky-50 border-sky-200 text-sky-700 cursor-not-allowed'
                        : isActive
                        ? isDark ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300 active:scale-95' : 'bg-emerald-100 border-emerald-400 text-emerald-800 active:scale-95'
                        : isDark ? 'bg-slate-900 border-slate-700 text-slate-400 active:scale-95' : 'bg-slate-200 border-slate-300 text-slate-600 active:scale-95'
                    )}
                    title={isProtected ? 'Core system plugin must remain active' : isActive ? 'Click to make Inactive (hide from sidebar)' : 'Click to make Active (show in sidebar)'}
                  >
                    <Power className="w-3 h-3" />
                    <span>{isActive ? 'Active' : 'Inactive'}</span>
                  </button>
                </div>

                {/* Description */}
                <p className={'text-xs line-clamp-2 leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-600')}>
                  {p.description || 'Dynamic client-compiled TSX plugin component.'}
                </p>

                {/* Route & Metadata */}
                <div className={'flex items-center gap-2 text-[10px] font-mono ' + (isDark ? 'text-slate-500' : 'text-slate-400')}>
                  <span>ID: {p.id}</span>
                  <span>•</span>
                  <span>Route: {p.route || '/' + p.id}</span>
                </div>

                {/* Target Area Selector */}
                <div className={'pt-2.5 pb-1 border-t flex flex-wrap items-center justify-between gap-2 ' + (isDark ? 'border-slate-800/60' : 'border-slate-200/80')}>
                  <div className="flex items-center gap-1.5">
                    <span className={'text-[11px] font-semibold ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>Area:</span>
                    <span className={'text-[10px] font-mono px-2 py-0.5 rounded font-bold border ' + (
                      isActive
                        ? isDark ? 'bg-blue-950/80 border-blue-700/60 text-blue-300' : 'bg-blue-50 border-blue-200 text-blue-700'
                        : isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500'
                    )}>
                      {getAreaLabel(p.target_area || p.targetArea || 'middle')}
                    </span>
                  </div>

                  <select
                    value={p.target_area || p.targetArea || 'middle'}
                    onChange={(e) => handleChangeTargetArea(p, e.target.value)}
                    className={'px-2 py-1 rounded text-xs font-semibold focus:outline-none border transition cursor-pointer ' + (
                      isDark
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-blue-500'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-blue-500'
                    )}
                    title="Choose layout area for this plugin (Top, Bottom, Left, Right, Middle, or Not shown)"
                  >
                    {['top', 'left', 'middle', 'right', 'bottom', 'not_shown'].map((area) => {
                      const occupant = area !== 'not_shown' ? activeAreasMap[area] : null;
                      const isOccupiedByOther = occupant && occupant.id !== p.id;
                      const isDisabled = isActive && isOccupiedByOther;
                      const label = getAreaLabel(area) + (isOccupiedByOther ? ' (Occupied: ' + occupant.name + ')' : '');
                      return (
                        <option key={area} value={area} disabled={isDisabled}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Actions Footer */}
              <div className={'pt-4 mt-3 border-t flex items-center justify-between gap-2 ' + (isDark ? 'border-slate-800/80' : 'border-slate-100')}>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => gaw.navigation.openPlugin(p.id)}
                    className={'flex items-center gap-1 px-3 py-1.5 rounded-lg text-white text-xs font-semibold shadow transition active:scale-95 ' + (
                      isSystem ? 'bg-sky-600 hover:bg-sky-500' : 'bg-emerald-600 hover:bg-emerald-500'
                    )}
                  >
                    <Play className="w-3 h-3 fill-white" />
                    <span>Open</span>
                  </button>
                  <button
                    onClick={() => gaw.plugins.openInIDE(p.id, p.name)}
                    className={'flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition active:scale-95 ' + (
                      isSystem
                        ? isDark ? 'bg-slate-900 hover:bg-slate-800 text-sky-300 border-slate-700 hover:border-sky-500/50' : 'bg-slate-50 hover:bg-slate-100 text-sky-700 border-slate-300 hover:border-sky-400'
                        : isDark ? 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-slate-700 hover:border-emerald-500/50' : 'bg-slate-50 hover:bg-slate-100 text-emerald-700 border-slate-300 hover:border-emerald-400'
                    )}
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit in IDE</span>
                  </button>
                </div>

                {isProtected ? (
                  <span
                    className={'flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-semibold select-text ' + (
                      isDark ? 'bg-sky-950/60 border-sky-700/50 text-sky-300' : 'bg-sky-50 border-sky-200 text-sky-700'
                    )}
                    title="Core System Plugin - Cannot be deleted to ensure application remains operational"
                  >
                    <Shield className="w-3.5 h-3.5 text-sky-500" />
                    <span>Protected</span>
                  </span>
                ) : (
                  <button
                    onClick={() => setDeleteModalPlugin(p)}
                    className={'p-1.5 rounded-lg transition ' + (
                      isDark ? 'hover:bg-red-950/60 text-slate-500 hover:text-red-400' : 'hover:bg-red-50 text-slate-400 hover:text-red-600'
                    )}
                    title="Delete plugin from app database"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModalPlugin && (
        <div
          onClick={() => setDeleteModalPlugin(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={'w-full max-w-md border rounded-2xl shadow-2xl p-6 space-y-4 ' + (
              isDark ? 'bg-slate-900 border-red-800/80 text-slate-100' : 'bg-white border-red-200 text-slate-900'
            )}
          >
            <div className="flex items-center gap-3 text-red-500">
              <div className={'w-10 h-10 rounded-full border flex items-center justify-center flex-shrink-0 ' + (
                isDark ? 'bg-red-950/80 border-red-800/80' : 'bg-red-50 border-red-200'
              )}>
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Delete Plugin from App?</h3>
                <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>{deleteModalPlugin.name}</p>
              </div>
            </div>

            <div className={'p-3.5 border rounded-xl text-xs space-y-2 ' + (
              isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            )}>
              <p className="font-semibold text-red-500">Safe Deletion Guarantee:</p>
              <p className="leading-relaxed">
                Only the plugin record inside this application's SQLite database (<code className={'font-mono ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>t_gaw_ext_plugins</code> / <code className={'font-mono ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>t_gaw_plugins</code>) will be removed.
              </p>
              <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                Your original source file on local disk or Clockie H2 Drives will <strong>not</strong> be deleted or touched.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteModalPlugin(null)}
                className={'px-4 py-2 rounded-lg text-xs font-semibold transition ' + (
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                )}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow transition active:scale-95"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
`;

export const DEFAULT_FILE_MANAGER_PLUGIN_CODE = `/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useRef): https://react.dev/reference/react/hooks
 * - Tailwind CSS Utility Classes: https://tailwindcss.com/docs
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  FolderOpen,
  PlusCircle,
  HardDrive,
  Cloud,
  Sparkles,
  Clock,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  ExternalLink,
  Database,
  Save,
  Check,
  Edit2,
  Building2,
  Tag,
  ShieldCheck,
  Loader2
} from 'lucide-react';

const H2_PREF_STORAGE_KEY = 'gaw_fm_use_h2_bridge';
const PENDING_ACTION_STORAGE_KEY = 'gaw_fm_pending_action';

export default function FileManagerPlugin({ gaw }) {
  const [storageMeta, setStorageMeta] = useState(() => gaw.storage.getMetadata());
  const [bridgeState, setBridgeState] = useState(() => gaw.bridge.getState());
  const [recentFiles, setRecentFiles] = useState(() => gaw.workspace.getRecentFiles());
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [subTab, setSubTab] = useState('database');

  // Visual highlight & refs so File -> Database menu items scroll to and activate the right card
  const [highlightedCard, setHighlightedCard] = useState(null);
  const highlightTimerRef = useRef(null);
  const openCardRef = useRef(null);
  const dbNameCardRef = useRef(null);
  const closeCardRef = useRef(null);
  const dbNameInputRef = useRef(null);

  // Busy flags for async storage/bridge operations
  const [isOpeningDb, setIsOpeningDb] = useState(false);
  const [isSavingDb, setIsSavingDb] = useState(false);
  const [isRenamingDb, setIsRenamingDb] = useState(false);
  const [isClosingDb, setIsClosingDb] = useState(false);

  const isDbActive = !!storageMeta && !!(storageMeta.fileName || storageMeta.filePath || (gaw.db?.getTables && gaw.db.getTables().length));
  const hasLocalFile = !!storageMeta?.hasFileHandle;
  const isBridgeConnected = bridgeState?.status === 'connected';
  const hasBridgeFile = isBridgeConnected && !!bridgeState?.activeFile;
  const isUnsaved = storageMeta?.syncStatus === 'dirty';

  // Count active connected drives reported by Clockie H2 Bridge
  const connectedDrives = Object.entries(bridgeState?.drives || {}).filter(([, info]) => Boolean(info && info.connected));
  const hasActiveH2Drives = isBridgeConnected && connectedDrives.length > 0;

  // User preference for the "Use H2 Bridge" toggle slider (defaults ON when drives are active)
  const [useH2Preference, setUseH2Preference] = useState(() => {
    try {
      const saved = localStorage.getItem(H2_PREF_STORAGE_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    } catch {
      // ignore storage errors
    }
    return true;
  });

  // Effective toggle state: forced OFF whenever H2 Bridge is offline or has no active connected drives
  const effectiveUseH2 = hasActiveH2Drives && useH2Preference;

  const toggleUseH2 = () => {
    if (!hasActiveH2Drives) return;
    const next = !useH2Preference;
    setUseH2Preference(next);
    try {
      localStorage.setItem(H2_PREF_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const formatProv = (p) => {
    if (p === 'pcloud') return 'pCloud';
    if (p === 'gdrive') return 'Google Drive';
    if (p === 'dropbox') return 'Dropbox';
    if (p === 'local') return 'Local Drive';
    return p || 'Clockie H2';
  };

  // Unified Application Title reader (prefers app_name, falls back to legacy app_title)
  const readUnifiedAppTitle = () => {
    if (!gaw.workspace?.getSetting) return 'New Application';
    const fromName = gaw.workspace.getSetting('app_name', '');
    if (fromName && fromName.trim()) return fromName;
    const fromTitle = gaw.workspace.getSetting('app_title', '');
    if (fromTitle && fromTitle.trim()) return fromTitle;
    return 'New Application';
  };

  // Active Database Information (Editable)
  const [appTitle, setAppTitle] = useState(() => readUnifiedAppTitle());
  const [companyName, setCompanyName] = useState(() =>
    gaw.workspace?.getSetting ? gaw.workspace.getSetting('company_name', 'None') : 'None'
  );
  const [dbName, setDbName] = useState(() =>
    storageMeta.fileName || 'new_database.sqlite'
  );

  // Field being edited inline ('dbName' | 'appTitle' | 'companyName' | null)
  const [editingField, setEditingField] = useState(null);
  const [dbNameIntent, setDbNameIntent] = useState('rename'); // 'rename' | 'saveAs'
  const [tempValue, setTempValue] = useState('');

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  useEffect(() => {
    if (!showClearConfirm) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowClearConfirm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showClearConfirm]);

  const isDark = currentTheme === 'vs-dark';

  const syncLocalMetadataFromHost = () => {
    const meta = gaw.storage.getMetadata();
    setStorageMeta(meta);
    if (meta && meta.fileName) {
      setDbName(meta.fileName);
    }
    if (gaw.workspace?.getSetting) {
      setAppTitle(readUnifiedAppTitle());
      setCompanyName(gaw.workspace.getSetting('company_name', 'None'));
    }
    setRecentFiles(gaw.workspace.getRecentFiles());
  };

  useEffect(() => {
    const unsubStorage = gaw.storage.onStatusChange((meta) => {
      setStorageMeta(meta);
      if (meta && meta.fileName) {
        setDbName(meta.fileName);
      }
    });
    const unsubBridge = gaw.bridge.subscribe((st) => {
      setBridgeState(st);
    });
    const unsubRecent = gaw.eventBus.on('recent_files_changed', () => {
      setRecentFiles(gaw.workspace.getRecentFiles());
    });
    const unsubDb = gaw.eventBus.on('db_changed', () => {
      syncLocalMetadataFromHost();
    });

    return () => {
      unsubStorage();
      unsubBridge();
      unsubRecent();
      if (unsubDb) unsubDb();
    };
  }, [gaw]);

  // Helper to smoothly scroll a card into view and apply a temporary ring highlight
  const pulseCard = (cardKey, refObj) => {
    setSubTab('database');
    setHighlightedCard(cardKey);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedCard(null);
    }, 2400);

    requestAnimationFrame(() => {
      setTimeout(() => {
        refObj?.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
    });
  };

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const normalizeDbFileName = (raw) => {
    const clean = (raw || '').trim();
    if (!clean) return '';
    return /\.(sqlite|db|sqlite3)$/i.test(clean) ? clean : clean + '.sqlite';
  };

  const activateDbNameEditor = (intent) => {
    const latestMeta = gaw.storage.getMetadata();
    const latestName = latestMeta?.fileName || dbName || 'new_database.sqlite';
    setSubTab('database');
    setEditingField('dbName');
    setDbNameIntent(intent === 'saveAs' ? 'saveAs' : 'rename');
    setTempValue(latestName);
    pulseCard(intent === 'saveAs' ? 'saveAs' : 'rename', dbNameCardRef);
    setTimeout(() => {
      if (dbNameInputRef.current) {
        dbNameInputRef.current.focus();
        const dotIdx = latestName.lastIndexOf('.');
        if (dotIdx > 0) {
          dbNameInputRef.current.setSelectionRange(0, dotIdx);
        } else {
          dbNameInputRef.current.select();
        }
      }
    }, 80);
  };

  // Smart Save: saves directly to active H2 or Local Disk target, or activates Save As if unbound
  const handleSaveDatabaseSmart = async () => {
    if (isSavingDb) return false;
    const latestBridge = gaw.bridge.getState();
    const latestMeta = gaw.storage.getMetadata();
    const boundH2 = latestBridge?.status === 'connected' && !!latestBridge?.activeFile;
    const boundLocal = !!latestMeta?.hasFileHandle;

    if (boundH2) {
      setIsSavingDb(true);
      try {
        const ok = await gaw.bridge.saveDatabase();
        if (ok) {
          syncLocalMetadataFromHost();
        }
        return ok;
      } catch (err) {
        gaw.toast.error('Failed to save database to Clockie H2: ' + (err?.message || 'Unknown error'));
        return false;
      } finally {
        setIsSavingDb(false);
      }
    }

    if (boundLocal) {
      setIsSavingDb(true);
      try {
        const ok = await gaw.storage.save();
        if (ok) {
          syncLocalMetadataFromHost();
        }
        return ok;
      } catch (err) {
        gaw.toast.error('Failed to save local database: ' + (err?.message || 'Unknown error'));
        return false;
      } finally {
        setIsSavingDb(false);
      }
    }

    // Unbound in-memory database: guide user into the Save As panel
    gaw.toast.info('Choose a file name and save destination below to save this database.');
    activateDbNameEditor('saveAs');
    return false;
  };

  // Handle menu-driven actions emitted by IDE (File -> Database -> Open / Save / Save As / Rename / Close)
  const applyMenuActionRef = useRef(null);
  applyMenuActionRef.current = (action) => {
    if (!action) return;
    if (action === 'open') {
      pulseCard('open', openCardRef);
    } else if (action === 'rename') {
      activateDbNameEditor('rename');
    } else if (action === 'saveAs') {
      activateDbNameEditor('saveAs');
    } else if (action === 'close') {
      pulseCard('close', closeCardRef);
    } else if (action === 'save') {
      void handleSaveDatabaseSmart();
    }
  };

  useEffect(() => {
    // 1. Check one-shot pending action stored before this view mounted
    try {
      const pending = sessionStorage.getItem(PENDING_ACTION_STORAGE_KEY);
      if (pending) {
        sessionStorage.removeItem(PENDING_ACTION_STORAGE_KEY);
        applyMenuActionRef.current?.(pending);
      }
    } catch {
      // ignore sessionStorage errors
    }

    // 2. Listen for live events when File & Workspace Manager is already open
    const unsubAction = gaw.eventBus?.on('file_manager_action', (payload) => {
      const action = typeof payload === 'string' ? payload : payload?.action;
      if (action) {
        try {
          sessionStorage.removeItem(PENDING_ACTION_STORAGE_KEY);
        } catch {
          // ignore
        }
        applyMenuActionRef.current?.(action);
      }
    });
    return () => {
      if (unsubAction) unsubAction();
    };
  }, [gaw.eventBus]);

  const handleStartEdit = (field) => {
    if (field === 'dbName') {
      activateDbNameEditor('rename');
      return;
    }
    setEditingField(field);
    if (field === 'appTitle') setTempValue(appTitle);
    if (field === 'companyName') setTempValue(companyName);
  };

  const handleCancelEdit = () => {
    setEditingField(null);
    setTempValue('');
  };

  // Rename button inside the Database File Name card
  const handleRenameDatabase = async () => {
    const finalName = normalizeDbFileName(tempValue);
    if (!finalName) {
      gaw.toast.warning('Database file name cannot be empty.');
      return;
    }

    if (hasBridgeFile && gaw.bridge?.renameDatabase) {
      setIsRenamingDb(true);
      try {
        const ok = await gaw.bridge.renameDatabase(finalName);
        if (ok) {
          setDbName(finalName);
          syncLocalMetadataFromHost();
          setEditingField(null);
          setTempValue('');
        }
      } catch (err) {
        gaw.toast.error('Failed to rename cloud database: ' + (err?.message || 'Unknown error'));
      } finally {
        setIsRenamingDb(false);
      }
      return;
    }

    if (gaw.storage.setFileName) {
      gaw.storage.setFileName(finalName);
    } else if (gaw.storage.markDirty) {
      gaw.storage.markDirty();
    }
    setDbName(finalName);
    syncLocalMetadataFromHost();
    setEditingField(null);
    setTempValue('');
    gaw.toast.success('Database file name updated to ' + finalName + '. Click Save to write the renamed file.');
  };

  // Save (Save As) button inside the Database File Name card
  const handleSaveDatabaseAs = async () => {
    const finalName = normalizeDbFileName(tempValue || dbName);
    if (!finalName) {
      gaw.toast.warning('Database file name cannot be empty.');
      return;
    }

    setIsSavingDb(true);
    try {
      if (effectiveUseH2 && gaw.bridge?.pickSaveFile && gaw.bridge?.saveDatabaseAs) {
        const target = await gaw.bridge.pickSaveFile({
          title: 'Save Database As',
          defaultFileName: finalName,
          extensions: ['.sqlite', '.db', '.sqlite3'],
          initialProvider: bridgeState?.activeFile?.provider,
        });
        if (!target) return;

        const ok = await gaw.bridge.saveDatabaseAs({
          provider: target.provider,
          relativePath: target.relativePath,
          driveRoot: target.driveRoot,
          overwrite: target.overwriting,
        });
        if (ok) {
          syncLocalMetadataFromHost();
          setEditingField(null);
          setTempValue('');
        }
      } else {
        const ok = await gaw.storage.saveAs(finalName);
        if (ok) {
          syncLocalMetadataFromHost();
          setEditingField(null);
          setTempValue('');
        }
      }
    } catch (err) {
      gaw.toast.error('Failed to save database: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsSavingDb(false);
    }
  };

  // Explicit Save handlers for the Saving tab cards with busy state, error handling, and metadata sync
  const handleSaveBridgeDirect = async () => {
    if (isSavingDb || !isDbActive || !hasBridgeFile) return;
    setIsSavingDb(true);
    try {
      const ok = await gaw.bridge.saveDatabase();
      if (ok) {
        syncLocalMetadataFromHost();
        gaw.toast.success('Database saved to Clockie H2.');
      }
    } catch (err) {
      gaw.toast.error('Failed to save to Clockie H2: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsSavingDb(false);
    }
  };

  const handleSaveLocalDirect = async () => {
    if (isSavingDb || !isDbActive || !hasLocalFile) return;
    setIsSavingDb(true);
    try {
      const ok = await gaw.storage.save();
      if (ok) {
        syncLocalMetadataFromHost();
        gaw.toast.success('Database saved to local disk.');
      }
    } catch (err) {
      gaw.toast.error('Failed to save local database: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsSavingDb(false);
    }
  };

  // Save handler for Application Title and Organization / Company inline editors
  const handleSaveMetadataEdit = () => {
    const clean = tempValue.trim();
    if (editingField === 'appTitle') {
      const titleVal = clean || 'New Application';
      if (gaw.workspace?.setSetting) {
        // Keep canonical app_name and legacy app_title synchronized across App Preferences and header
        gaw.workspace.setSetting('app_name', titleVal);
        gaw.workspace.setSetting('app_title', titleVal);
      }
      setAppTitle(titleVal);
      gaw.toast.success('Application Title updated to "' + titleVal + '"');
    } else if (editingField === 'companyName') {
      const compVal = clean || 'None';
      if (gaw.workspace?.setSetting) {
        gaw.workspace.setSetting('company_name', compVal);
      }
      setCompanyName(compVal);
      gaw.toast.success('Organization Name updated to "' + compVal + '"');
    }
    setEditingField(null);
    setTempValue('');
  };

  const handleNewDatabase = () => {
    if (gaw.workspace?.createNewDatabase) {
      gaw.workspace.createNewDatabase('new_database.sqlite', 'New Application', 'None');
    }
    setDbName('new_database.sqlite');
    setAppTitle('New Application');
    setCompanyName('None');
    setStorageMeta(gaw.storage.getMetadata());
    gaw.workspace?.setSidebarOpen(true);
  };

  // Combined Open Database action (routes to Clockie H2 Cloud Picker or Local File Picker based on slider)
  const handleOpenDatabase = async () => {
    if (isOpeningDb) return;
    setIsOpeningDb(true);
    try {
      if (effectiveUseH2 && gaw.bridge?.pickFile) {
        const picked = await gaw.bridge.pickFile({
          title: 'Open SQLite Database',
          extensions: ['.db', '.sqlite', '.sqlite3'],
          initialProvider: bridgeState?.activeFile?.provider,
        });
        if (!picked) return;

        const ok = await gaw.bridge.openDatabase({
          provider: picked.provider,
          relativePath: picked.relativePath,
          driveRoot: picked.driveRoot,
          fileId: picked.fileId,
          name: picked.name,
        });
        if (ok) {
          gaw.workspace?.setSidebarOpen(true);
          syncLocalMetadataFromHost();
        }
      } else {
        const ok = await gaw.storage.openFile();
        if (ok) {
          gaw.workspace?.setSidebarOpen(true);
          syncLocalMetadataFromHost();
          gaw.toast.success('Local database opened successfully.');
        }
      }
    } catch (err) {
      gaw.toast.error('Failed to open database: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsOpeningDb(false);
    }
  };

  const handleOpenNorthwindDemo = () => {
    gaw.workspace.loadNorthwindDemo();
    gaw.workspace?.setSidebarOpen(true);
  };

  // Close without saving (confirms if there are unsaved changes)
  const handleCloseActiveDatabase = async (skipConfirm) => {
    if (isClosingDb) return;
    if (!skipConfirm && storageMeta.syncStatus === 'dirty') {
      const confirm = await gaw.dialog.confirm(
        'You have unsaved changes in the active database. Closing will discard unsaved modifications. Do you want to close?'
      );
      if (!confirm) return;
    }
    setIsClosingDb(true);
    try {
      await gaw.workspace.closeDatabase();
      setEditingField(null);
      setTempValue('');
      setStorageMeta(gaw.storage.getMetadata());
      setDbName('new_database.sqlite');
      setAppTitle('New Application');
      setCompanyName('None');
    } finally {
      setIsClosingDb(false);
    }
  };

  // Save and Close: saves first, and only closes if the save succeeds
  const handleSaveAndCloseDatabase = async () => {
    if (isSavingDb || isClosingDb) return;
    const saved = await handleSaveDatabaseSmart();
    if (saved) {
      await handleCloseActiveDatabase(true);
    }
  };

  const handleClearRecentFiles = () => {
    gaw.workspace.clearRecentFiles();
    setRecentFiles([]);
    setShowClearConfirm(false);
    gaw.toast.success('Recent files log cleared. (Disk and cloud files remain unchanged)');
  };

  const handleRemoveRecentFile = (id, e) => {
    e.stopPropagation();
    gaw.workspace.removeRecentFile(id);
    setRecentFiles(gaw.workspace.getRecentFiles());
    gaw.toast.info('Removed entry from recent files log.');
  };

  const handleOpenRecent = async (file) => {
    if (file.source === 'demo') {
      handleOpenNorthwindDemo();
    } else if (file.source === 'h2') {
      if (!isBridgeConnected) {
        gaw.toast.warning('Clockie H2 Bridge is not connected. Opening Clockie H2 Drives...');
        gaw.navigation.openPlugin('plugin_clockie_h2');
        return;
      }
      try {
        const ok = await gaw.bridge.openDatabase({
          provider: file.provider || 'dropbox',
          relativePath: file.path || file.name,
          driveRoot: file.driveRoot ?? true,
          fileId: file.fileId,
          name: file.name,
        });
        if (ok) {
          gaw.workspace?.setSidebarOpen(true);
          syncLocalMetadataFromHost();
        }
      } catch (err) {
        gaw.toast.error('Could not open Clockie H2 file: ' + (err?.message || 'File not found'));
      }
    } else {
      try {
        const ok = await gaw.storage.openFile();
        if (ok) {
          gaw.workspace?.setSidebarOpen(true);
          syncLocalMetadataFromHost();
          gaw.toast.success('Local database opened successfully.');
        }
      } catch (err) {
        gaw.toast.error('Failed to open local file: ' + (err?.message || 'Unknown error'));
      }
    }
  };

  function formatDate(iso) {
    if (!iso) return 'Unknown';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      const now = Date.now();
      const diff = (now - d.getTime()) / 1000;
      if (diff < 60) return 'Just now';
      if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
      if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return iso;
    }
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  const targetSummaryLabel = hasBridgeFile
    ? 'Clockie H2 (' + formatProv(bridgeState.activeFile?.provider) + ')'
    : storageMeta.hasFileHandle
    ? 'Local Disk Handle'
    : 'In-Memory Database';

  return (
    <div className={'p-4 md:p-6 max-w-6xl mx-auto space-y-6 pb-28 select-text ' + (isDark ? 'text-slate-100' : 'text-slate-800')}>
      {/* Top Header */}
      <div className={'flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b ' + (
        isDark ? 'border-slate-800' : 'border-slate-200'
      )}>
        <div className='flex items-center gap-3'>
          <div className={'w-10 h-10 rounded-xl flex items-center justify-center ' + (
            isDark ? 'bg-blue-600/20 border border-blue-500/30 text-blue-400' : 'bg-blue-50 border border-blue-200 text-blue-600'
          )}>
            <FolderOpen className='w-5 h-5' />
          </div>
          <div>
            <h1 className={'text-xl font-bold tracking-tight flex items-center gap-2 ' + (
              isDark ? 'text-white' : 'text-slate-900'
            )}>
              File & Workspace Manager
            </h1>
            <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
              Open, rename, save, and close SQLite databases across local storage and Clockie H2 drives.
            </p>
          </div>
        </div>

        {/* Status Badges */}
        <div className='flex items-center justify-center md:justify-end gap-2 flex-wrap'>
          {isBridgeConnected ? (
            <div className={'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs border-2 font-semibold shadow-sm ' + (
              isDark ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300' : 'bg-emerald-100 border-emerald-400 text-emerald-900'
            )}>
              <CheckCircle2 className='w-3.5 h-3.5 text-emerald-500' />
              <span>
                Clockie H2 Connected ({connectedDrives.length} {connectedDrives.length === 1 ? 'drive' : 'drives'})
              </span>
              <button
                type="button"
                onClick={() => gaw.navigation.openPlugin('plugin_clockie_h2')}
                className={'ml-1 text-[11px] underline font-bold cursor-pointer ' + (isDark ? 'text-emerald-300 hover:text-white' : 'text-emerald-900 hover:text-black')}
              >
                Open Drives
              </button>
            </div>
          ) : (
            <div className={'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs border-2 font-semibold shadow-sm ' + (
              isDark ? 'bg-slate-800/90 border-slate-700 text-slate-200' : 'bg-slate-200/90 border-slate-300 text-slate-800'
            )}>
              <Cloud className='w-3.5 h-3.5 text-blue-400' />
              <span>Clockie H2 Offline</span>
              <button
                type="button"
                onClick={() => gaw.navigation.openPlugin('plugin_clockie_h2')}
                className={'ml-1 text-[11px] underline font-bold cursor-pointer ' + (
                  isDark ? 'text-blue-300 hover:text-white' : 'text-blue-700 hover:text-blue-950'
                )}
              >
                Connect Bridge
              </button>
            </div>
          )}

          <div className={'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs border-2 font-semibold shadow-sm ' + (
            isDark ? 'bg-slate-800/90 border-slate-700 text-slate-200' : 'bg-slate-200/90 border-slate-300 text-slate-800'
          )}>
            <HardDrive className={'w-3.5 h-3.5 ' + (isDark ? 'text-blue-400' : 'text-blue-600')} />
            <span>Target: {targetSummaryLabel}</span>
          </div>
        </div>
      </div>

      {/* Centered Sub-Navbar under File & Workspace Manager heading */}
      <div className="flex justify-center items-center my-3 w-full">
        <div className={'inline-flex items-center gap-3 p-1.5 rounded-2xl border-2 transition-colors shadow-md ' + (
          isDark ? 'bg-slate-900/95 border-slate-800' : 'bg-slate-100 border-slate-300'
        )}>
          <button
            type="button"
            onClick={() => setSubTab('database')}
            className={'py-2 px-6 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer border-2 active:scale-95 ' + (
              subTab === 'database'
                ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                : (isDark ? 'bg-slate-800/90 text-slate-200 border-slate-700 hover:bg-slate-700 hover:border-slate-600 hover:text-white' : 'bg-slate-200/90 text-slate-800 border-slate-300/90 hover:bg-slate-300 hover:border-slate-400 hover:text-black')
            )}
          >
            <Database className='w-4 h-4' />
            <span>Database</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('saving')}
            className={'py-2 px-6 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer border-2 active:scale-95 ' + (
              subTab === 'saving'
                ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                : (isDark ? 'bg-slate-800/90 text-slate-200 border-slate-700 hover:bg-slate-700 hover:border-slate-600 hover:text-white' : 'bg-slate-200/90 text-slate-800 border-slate-300/90 hover:bg-slate-300 hover:border-slate-400 hover:text-black')
            )}
          >
            <Save className='w-4 h-4' />
            <span>Saving</span>
          </button>
        </div>
      </div>

      {/* ROUTE 1: DATABASE */}
      {subTab === 'database' && (
        <div className="space-y-6">
          {/* Active Database Overview & Metadata Card */}
          <div className={'rounded-2xl p-4 md:p-5 shadow-lg space-y-4 border ' + (
            isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          )}>
            <div className={'flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-4 ' + (
              isDark ? 'border-slate-800/80' : 'border-slate-100'
            )}>
              <div className='flex items-center gap-3'>
                <div className={'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ' + (
                  isDark ? 'bg-blue-600/20 border border-blue-500/30 text-blue-400' : 'bg-blue-50 border border-blue-200 text-blue-700'
                )}>
                  <Database className='w-5 h-5' />
                </div>
                <div>
                  <div className='flex items-center gap-2'>
                    <span className={'text-xs font-semibold ' + (isDark ? 'text-blue-300' : 'text-blue-700')}>
                      Active Database Information
                    </span>
                    {isUnsaved ? (
                      <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                        isDark ? 'bg-red-950/60 border-red-500/40 text-red-300' : 'bg-red-50 border-red-200 text-red-700'
                      )}>
                        Unsaved changes
                      </span>
                    ) : (
                      <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                        isDark ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      )}>
                        Saved
                      </span>
                    )}
                  </div>
                  <h2 className={'text-base md:text-lg font-bold font-mono mt-0.5 ' + (isDark ? 'text-white' : 'text-slate-900')}>
                    {dbName}
                  </h2>
                </div>
              </div>

              {/* Primary Save Database Button */}
              <div className='flex items-center gap-2 flex-wrap'>
                <button
                  type="button"
                  disabled={isSavingDb}
                  onClick={() => void handleSaveDatabaseSmart()}
                  className={'px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-sm active:scale-95 ' + (
                    isSavingDb
                      ? 'bg-slate-600 text-slate-200 cursor-wait opacity-75'
                      : isUnsaved
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                      : 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                  )}
                  title={
                    hasBridgeFile || hasLocalFile
                      ? 'Save active database to ' + targetSummaryLabel
                      : 'Choose a name and location to save this database'
                  }
                >
                  {isSavingDb ? <Loader2 className='w-3.5 h-3.5 animate-spin' /> : <Save className='w-3.5 h-3.5' />}
                  <span>{isSavingDb ? 'Saving...' : 'Save Database'}</span>
                </button>
              </div>
            </div>

            {/* Editable Details */}
            <div className='grid grid-cols-1 @[600px]:grid-cols-3 gap-3 py-2 border-b border-slate-800/40 cq-stack'>
              {/* 1. Database File Name (Unified Rename & Save As Card) */}
              <div
                ref={dbNameCardRef}
                className={'p-3.5 rounded-xl border transition-all duration-300 ' + (
                  highlightedCard === 'rename' || highlightedCard === 'saveAs'
                    ? (isDark ? 'bg-blue-950/30 border-blue-500 ring-2 ring-blue-500/50 shadow-lg' : 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/40 shadow-md')
                    : (isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200')
                )}
              >
                <div className='flex items-center justify-between mb-1.5'>
                  <span className={'flex items-center gap-1.5 text-xs font-semibold ' + (isDark ? 'text-blue-400' : 'text-blue-700')}>
                    <Database className='w-3.5 h-3.5' />
                    <span>
                      {editingField === 'dbName'
                        ? (dbNameIntent === 'saveAs' ? 'Save Database As' : 'Database File Name')
                        : 'Database File Name'}
                    </span>
                  </span>
                  {editingField !== 'dbName' && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit('dbName')}
                      className={'p-1 rounded transition cursor-pointer ' + (isDark ? 'hover:bg-blue-500/15 text-blue-400' : 'hover:bg-blue-100 text-blue-700')}
                      title='Rename or save database under a new name'
                    >
                      <Edit2 className='w-3.5 h-3.5' />
                    </button>
                  )}
                </div>

                {editingField === 'dbName' ? (
                  <div className='space-y-2.5'>
                    <input
                      ref={dbNameInputRef}
                      type='text'
                      value={tempValue}
                      onChange={(e) => setTempValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (dbNameIntent === 'saveAs') void handleSaveDatabaseAs();
                          else void handleRenameDatabase();
                        } else if (e.key === 'Escape') {
                          handleCancelEdit();
                        }
                      }}
                      placeholder='database_name.sqlite'
                      className={'w-full px-2.5 py-1.5 rounded-lg text-xs border font-mono font-semibold focus:outline-none focus:border-blue-500 ' + (
                        isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      )}
                      autoFocus
                    />

                    {/* Use H2 Bridge toggle for Save As destination */}
                    <div className={'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ' + (
                      isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
                    )}>
                      <span className={'font-medium ' + (
                        !hasActiveH2Drives
                          ? (isDark ? 'text-slate-500' : 'text-slate-400')
                          : (isDark ? 'text-slate-200' : 'text-slate-700')
                      )}>
                        Use H2 Bridge for Save
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={effectiveUseH2}
                        disabled={!hasActiveH2Drives}
                        onClick={toggleUseH2}
                        className={'relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ' + (
                          !hasActiveH2Drives
                            ? (isDark ? 'bg-slate-800 cursor-not-allowed opacity-50' : 'bg-slate-200 cursor-not-allowed opacity-60')
                            : effectiveUseH2
                            ? 'bg-blue-600 cursor-pointer'
                            : (isDark ? 'bg-slate-700 cursor-pointer' : 'bg-slate-300 cursor-pointer')
                        )}
                        title={
                          hasActiveH2Drives
                            ? (effectiveUseH2 ? 'Save copy to a Clockie H2 cloud drive' : 'Save copy to your local computer')
                            : 'Clockie H2 Bridge is offline or has no connected drives'
                        }
                      >
                        <span
                          className={'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ' + (
                            effectiveUseH2 ? 'translate-x-5' : 'translate-x-0.5'
                          )}
                        />
                      </button>
                    </div>

                    {/* Unified Rename, Save, and Cancel buttons */}
                    <div className='flex items-center gap-1.5 flex-wrap'>
                      <button
                        type="button"
                        disabled={isRenamingDb || isSavingDb}
                        onClick={() => void handleRenameDatabase()}
                        className={'px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50'}
                        title={hasBridgeFile ? 'Rename this database file in place on Clockie H2' : 'Update the active database name'}
                      >
                        {isRenamingDb ? <Loader2 className='w-3 h-3 animate-spin' /> : <Edit2 className='w-3 h-3' />}
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRenamingDb || isSavingDb}
                        onClick={() => void handleSaveDatabaseAs()}
                        className={'px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50'}
                        title={effectiveUseH2 ? 'Save database copy to a Clockie H2 drive' : 'Save database copy to a local file'}
                      >
                        {isSavingDb ? <Loader2 className='w-3 h-3 animate-spin' /> : <Save className='w-3 h-3' />}
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRenamingDb || isSavingDb}
                        onClick={handleCancelEdit}
                        className={'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ' + (
                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                        )}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className={'font-mono font-bold text-xs md:text-sm truncate ' + (isDark ? 'text-white' : 'text-slate-900')}>
                      {dbName}
                    </p>
                    <p className={'text-[11px] font-mono mt-1 flex items-center gap-1.5 truncate ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      {hasBridgeFile ? (
                        <Cloud className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                      ) : (
                        <HardDrive className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                      )}
                      <span className={(hasBridgeFile ? 'text-blue-400' : 'text-emerald-500') + ' font-semibold truncate'}>
                        {hasBridgeFile ? (bridgeState.activeFile?.relativePath || dbName) : (storageMeta.filePath || dbName)}
                      </span>
                    </p>
                  </div>
                )}

                <div className={'mt-2.5 p-2 rounded-lg text-[11px] leading-relaxed border ' + (
                  isDark ? 'bg-blue-950/25 border-blue-800/40 text-blue-200' : 'bg-blue-50 border-blue-200 text-blue-900'
                )}>
                  {hasBridgeFile
                    ? 'Rename updates the file in place on ' + formatProv(bridgeState.activeFile?.provider) + '. Use Save to write a copy under a new name or location.'
                    : 'Rename updates the workspace file name (marking it unsaved). Use Save to write a copy to disk or Clockie H2.'}
                </div>
              </div>

              {/* 2. Application Title */}
              <div className={'p-3.5 rounded-xl border transition ' + (
                isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
              )}>
                <div className='flex items-center justify-between mb-1.5'>
                  <span className={'flex items-center gap-1.5 text-xs font-semibold ' + (isDark ? 'text-blue-400' : 'text-blue-700')}>
                    <Tag className='w-3.5 h-3.5' />
                    <span>Application Title</span>
                  </span>
                  {editingField !== 'appTitle' && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit('appTitle')}
                      className={'p-1 rounded transition cursor-pointer ' + (isDark ? 'hover:bg-blue-500/15 text-blue-400' : 'hover:bg-blue-100 text-blue-700')}
                      title='Change application title'
                    >
                      <Edit2 className='w-3.5 h-3.5' />
                    </button>
                  )}
                </div>

                {editingField === 'appTitle' ? (
                  <div className='space-y-2'>
                    <input
                      type='text'
                      value={tempValue}
                      onChange={(e) => setTempValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveMetadataEdit();
                        else if (e.key === 'Escape') handleCancelEdit();
                      }}
                      placeholder='Application Title'
                      className={'w-full px-2.5 py-1.5 rounded-lg text-xs border font-semibold focus:outline-none focus:border-blue-500 ' + (
                        isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      )}
                      autoFocus
                    />
                    <div className='flex items-center gap-1.5'>
                      <button
                        type="button"
                        onClick={handleSaveMetadataEdit}
                        className='px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer'
                      >
                        <Check className='w-3 h-3' />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className={'px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ' + (
                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                        )}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className={'font-semibold text-xs md:text-sm truncate ' + (isDark ? 'text-white' : 'text-slate-900')}>
                      {appTitle}
                    </p>
                    <p className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Saved in database settings (app_name / app_title).
                    </p>
                  </div>
                )}
              </div>

              {/* 3. Organization / Company */}
              <div className={'p-3.5 rounded-xl border transition ' + (
                isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
              )}>
                <div className='flex items-center justify-between mb-1.5'>
                  <span className={'flex items-center gap-1.5 text-xs font-semibold ' + (isDark ? 'text-blue-400' : 'text-blue-700')}>
                    <Building2 className='w-3.5 h-3.5' />
                    <span>Organization / Company</span>
                  </span>
                  {editingField !== 'companyName' && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit('companyName')}
                      className={'p-1 rounded transition cursor-pointer ' + (isDark ? 'hover:bg-blue-500/15 text-blue-400' : 'hover:bg-blue-100 text-blue-700')}
                      title='Change organization name'
                    >
                      <Edit2 className='w-3.5 h-3.5' />
                    </button>
                  )}
                </div>

                {editingField === 'companyName' ? (
                  <div className='space-y-2'>
                    <input
                      type='text'
                      value={tempValue}
                      onChange={(e) => setTempValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveMetadataEdit();
                        else if (e.key === 'Escape') handleCancelEdit();
                      }}
                      placeholder='Organization Name'
                      className={'w-full px-2.5 py-1.5 rounded-lg text-xs border font-semibold focus:outline-none focus:border-blue-500 ' + (
                        isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      )}
                      autoFocus
                    />
                    <div className='flex items-center gap-1.5'>
                      <button
                        type="button"
                        onClick={handleSaveMetadataEdit}
                        className='px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer'
                      >
                        <Check className='w-3 h-3' />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className={'px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ' + (
                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                        )}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className={'font-semibold text-xs md:text-sm truncate ' + (isDark ? 'text-white' : 'text-slate-900')}>
                      {companyName}
                    </p>
                    <p className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Saved in database settings (company_name).
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Row: Stats Grid */}
            <div className='grid grid-cols-1 @[400px]:grid-cols-2 @[650px]:grid-cols-4 gap-3 text-xs pt-1 cq-stack'>
              <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-950/60 border-slate-800/60' : 'bg-slate-50 border-slate-200')}>
                <span className={'block text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>File Path</span>
                <span
                  className={'font-mono font-semibold text-xs mt-0.5 block truncate ' + (hasBridgeFile ? 'text-blue-400' : 'text-emerald-500')}
                  title={hasBridgeFile ? (bridgeState.activeFile?.relativePath || dbName) : (storageMeta.filePath || dbName)}
                >
                  {hasBridgeFile ? (bridgeState.activeFile?.relativePath || dbName) : (storageMeta.filePath || dbName)}
                </span>
              </div>
              <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-950/60 border-slate-800/60' : 'bg-slate-50 border-slate-200')}>
                <span className={'block text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>File Size</span>
                <span className={'font-mono font-semibold mt-0.5 block ' + (isDark ? 'text-white' : 'text-slate-900')}>
                  {formatBytes(storageMeta.fileSize)}
                </span>
              </div>
              <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-950/60 border-slate-800/60' : 'bg-slate-50 border-slate-200')}>
                <span className={'block text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Storage Target</span>
                <span className={'font-semibold mt-0.5 block ' + (isDark ? 'text-white' : 'text-slate-900')}>
                  {targetSummaryLabel}
                </span>
              </div>
              <div className={'p-3 rounded-xl border ' + (isDark ? 'bg-slate-950/60 border-slate-800/60' : 'bg-slate-50 border-slate-200')}>
                <span className={'block text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>Database Tables</span>
                <span className={'font-semibold mt-0.5 block ' + (isDark ? 'text-white' : 'text-slate-900')}>
                  {gaw.db.getTables().length + ' tables'}
                </span>
              </div>
            </div>
          </div>

          {/* Dedicated Close Database Card (activated by File -> Database -> Close) */}
          <div
            ref={closeCardRef}
            className={'rounded-2xl p-4 md:p-5 shadow-lg border transition-all duration-300 ' + (
              highlightedCard === 'close'
                ? (isDark ? 'bg-red-950/20 border-red-500 ring-2 ring-red-500/50' : 'bg-red-50/60 border-red-500 ring-2 ring-red-500/35')
                : (isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm')
            )}
          >
            <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-4'>
              <div className='flex items-start gap-3'>
                <div className={'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ' + (
                  isUnsaved
                    ? (isDark ? 'bg-red-600/20 border border-red-500/30 text-red-400' : 'bg-red-50 border border-red-200 text-red-600')
                    : (isDark ? 'bg-emerald-600/20 border border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border border-emerald-200 text-emerald-600')
                )}>
                  {isUnsaved ? <AlertCircle className='w-5 h-5' /> : <CheckCircle2 className='w-5 h-5' />}
                </div>
                <div>
                  <div className='flex items-center gap-2 flex-wrap'>
                    <h3 className={'text-sm font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                      Close Database
                    </h3>
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isUnsaved
                        ? (isDark ? 'bg-red-950/60 border-red-500/40 text-red-300' : 'bg-red-50 border-red-200 text-red-700')
                        : (isDark ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                    )}>
                      {isUnsaved ? 'Needs saving before close' : 'All changes saved'}
                    </span>
                  </div>
                  <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                    {isUnsaved
                      ? 'The active database "' + dbName + '" has unsaved modifications. Save your changes first, or use Save and Close to save before closing.'
                      : 'The active database "' + dbName + '" has no unsaved changes and can be closed safely.'}
                  </p>
                </div>
              </div>

              {/* Save, Save and Close, and Close buttons */}
              <div className='flex items-center gap-2 flex-wrap flex-shrink-0'>
                <button
                  type="button"
                  disabled={!isUnsaved || isSavingDb || isClosingDb}
                  onClick={() => void handleSaveDatabaseSmart()}
                  className={'px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ' + (
                    !isUnsaved || isSavingDb || isClosingDb
                      ? (isDark ? 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-50' : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60')
                      : 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm active:scale-95 cursor-pointer'
                  )}
                  title={isUnsaved ? 'Save changes and keep the database open' : 'No unsaved changes to save'}
                >
                  {isSavingDb ? <Loader2 className='w-3.5 h-3.5 animate-spin' /> : <Save className='w-3.5 h-3.5' />}
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  disabled={!isUnsaved || isSavingDb || isClosingDb}
                  onClick={() => void handleSaveAndCloseDatabase()}
                  className={'px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ' + (
                    !isUnsaved || isSavingDb || isClosingDb
                      ? (isDark ? 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-50' : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60')
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm active:scale-95 cursor-pointer'
                  )}
                  title={isUnsaved ? 'Save changes first, then close the database' : 'No unsaved changes — use Close directly'}
                >
                  {isSavingDb ? <Loader2 className='w-3.5 h-3.5 animate-spin' /> : <Check className='w-3.5 h-3.5' />}
                  <span>Save and Close</span>
                </button>

                <button
                  type="button"
                  disabled={isSavingDb || isClosingDb}
                  onClick={() => void handleCloseActiveDatabase(false)}
                  className={'px-3.5 py-2 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 active:scale-95 cursor-pointer disabled:opacity-50 ' + (
                    isDark
                      ? 'bg-red-950/50 hover:bg-red-900/70 border-red-700/60 text-red-200'
                      : 'bg-red-50 hover:bg-red-100 border-red-300 text-red-700'
                  )}
                  title='Close the active database and reset to a blank workspace'
                >
                  {isClosingDb ? <Loader2 className='w-3.5 h-3.5 animate-spin' /> : <X className='w-3.5 h-3.5 text-red-500' />}
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>

          {/* Launch & Open Database Options (3-card row with combined Open Database card) */}
          <div>
            <h2 className={'text-sm font-bold mb-3 ' + (isDark ? 'text-blue-300' : 'text-blue-700')}>
              Launch & Open Databases
            </h2>
            <div className='grid grid-cols-1 @[640px]:grid-cols-3 gap-4 cq-stack'>
              {/* Card 1: Create New Database */}
              <div className={'rounded-2xl p-5 shadow-lg flex flex-col justify-between transition group border ' + (
                isDark ? 'bg-slate-900 border-slate-800 hover:border-blue-500/50' : 'bg-white border-slate-200 hover:border-blue-300 shadow-sm'
              )}>
                <div className='space-y-3'>
                  <div className={'w-12 h-12 rounded-xl flex items-center justify-center group-hover:scale-105 transition ' + (
                    isDark ? 'bg-blue-600/20 border border-blue-500/30 text-blue-400' : 'bg-blue-50 border border-blue-200 text-blue-600'
                  )}>
                    <PlusCircle className='w-6 h-6' />
                  </div>
                  <div>
                    <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Create New Database</h3>
                    <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      Creates a fresh database named "new_database.sqlite" with the minimal starting set.
                    </p>
                  </div>
                </div>
                <div className='pt-5'>
                  <button
                    type="button"
                    onClick={handleNewDatabase}
                    className='w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer'
                  >
                    <PlusCircle className='w-4 h-4' />
                    <span>Create New Database</span>
                  </button>
                </div>
              </div>

              {/* Card 2: Combined Open Database Card with "Use H2 Bridge" slider */}
              <div
                ref={openCardRef}
                className={'rounded-2xl p-5 shadow-lg flex flex-col justify-between transition-all duration-300 group border ' + (
                  highlightedCard === 'open'
                    ? (isDark ? 'bg-blue-950/30 border-blue-500 ring-2 ring-blue-500/50' : 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/40 shadow-md')
                    : (isDark ? 'bg-slate-900 border-slate-800 hover:border-blue-500/50' : 'bg-white border-slate-200 hover:border-blue-300 shadow-sm')
                )}
              >
                <div className='space-y-3'>
                  <div className='flex items-center justify-between gap-2'>
                    <div className={'w-12 h-12 rounded-xl flex items-center justify-center group-hover:scale-105 transition ' + (
                      isDark ? 'bg-blue-600/20 border border-blue-500/30 text-blue-400' : 'bg-blue-50 border border-blue-200 text-blue-600'
                    )}>
                      {effectiveUseH2 ? <Cloud className='w-6 h-6' /> : <HardDrive className='w-6 h-6' />}
                    </div>
                    {hasActiveH2Drives ? (
                      <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                        isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      )}>
                        H2 Ready
                      </span>
                    ) : (
                      <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                        isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-200'
                      )}>
                        Local Only
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Open Database</h3>
                    <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      {effectiveUseH2
                        ? 'Open a SQLite database (.db, .sqlite, .sqlite3) from any connected Clockie H2 drive with live watching.'
                        : 'Open a SQLite database (.db, .sqlite, .sqlite3) stored directly on your computer.'}
                    </p>
                  </div>

                  {/* Use H2 Bridge Yes/No Slider */}
                  <div className={'p-2.5 rounded-xl border space-y-1.5 ' + (
                    isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                  )}>
                    <div className='flex items-center justify-between gap-2'>
                      <span className={'text-xs font-semibold ' + (
                        !hasActiveH2Drives
                          ? (isDark ? 'text-slate-500' : 'text-slate-400')
                          : (isDark ? 'text-slate-200' : 'text-slate-800')
                      )}>
                        Use H2 Bridge
                      </span>
                      <div className='flex items-center gap-2'>
                        <span className={'text-[11px] font-semibold ' + (
                          effectiveUseH2
                            ? (isDark ? 'text-emerald-400' : 'text-emerald-700')
                            : (isDark ? 'text-slate-400' : 'text-slate-500')
                        )}>
                          {effectiveUseH2 ? 'Yes' : 'No'}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={effectiveUseH2}
                          disabled={!hasActiveH2Drives}
                          onClick={toggleUseH2}
                          className={'relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ' + (
                            !hasActiveH2Drives
                              ? (isDark ? 'bg-slate-800 cursor-not-allowed opacity-50' : 'bg-slate-200 cursor-not-allowed opacity-60')
                              : effectiveUseH2
                              ? 'bg-emerald-600 cursor-pointer'
                              : (isDark ? 'bg-slate-700 cursor-pointer' : 'bg-slate-300 cursor-pointer')
                          )}
                          title={
                            hasActiveH2Drives
                              ? 'Toggle between Clockie H2 cloud drives and local disk'
                              : 'Inactive because Clockie H2 Bridge is offline or has no active drives'
                          }
                        >
                          <span
                            className={'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ' + (
                              effectiveUseH2 ? 'translate-x-5' : 'translate-x-0.5'
                            )}
                          />
                        </button>
                      </div>
                    </div>

                    {!hasActiveH2Drives && (
                      <p className={'text-[11px] leading-snug ' + (isDark ? 'text-slate-500' : 'text-slate-500')}>
                        {!isBridgeConnected
                          ? 'Clockie H2 Bridge is inactive. '
                          : 'No cloud or bridge drives are currently connected. '}
                        <button
                          type="button"
                          onClick={() => gaw.navigation.openPlugin('plugin_clockie_h2')}
                          className={'underline font-semibold cursor-pointer ' + (isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-700 hover:text-blue-900')}
                        >
                          Manage drives
                        </button>
                      </p>
                    )}
                  </div>
                </div>

                <div className='pt-5'>
                  <button
                    type="button"
                    disabled={isOpeningDb}
                    onClick={() => void handleOpenDatabase()}
                    className={'w-full py-2.5 rounded-xl text-white text-xs font-semibold shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer disabled:opacity-60 ' + (
                      effectiveUseH2
                        ? 'bg-blue-600 hover:bg-blue-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    )}
                  >
                    {isOpeningDb ? (
                      <Loader2 className='w-4 h-4 animate-spin' />
                    ) : effectiveUseH2 ? (
                      <Cloud className='w-4 h-4' />
                    ) : (
                      <FolderOpen className='w-4 h-4' />
                    )}
                    <span>
                      {isOpeningDb
                        ? 'Opening...'
                        : effectiveUseH2
                        ? 'Open Cloud Drive...'
                        : 'Open Local File...'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Card 3: Northwind Demo */}
              <div className={'rounded-2xl p-5 shadow-lg flex flex-col justify-between transition group border ' + (
                isDark
                  ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border-emerald-900/40 hover:border-emerald-600/50'
                  : 'bg-gradient-to-br from-white via-white to-emerald-50/50 border-emerald-200 hover:border-emerald-300 shadow-sm'
              )}>
                <div className='space-y-3'>
                  <div className={'w-12 h-12 rounded-xl flex items-center justify-center group-hover:scale-105 transition ' + (
                    isDark ? 'bg-emerald-600/20 border border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                  )}>
                    <Sparkles className='w-6 h-6' />
                  </div>
                  <div>
                    <div className='flex items-center gap-2 flex-wrap'>
                      <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Open Northwind Demo</h3>
                      <span className={'px-1.5 py-0.5 rounded text-[11px] font-semibold ' + (
                        isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      )}>
                        Demo Template
                      </span>
                    </div>
                    <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      Open the full Northwind Modern Commerce sample suite with orders, inventory, CRM, and reports.
                    </p>
                  </div>
                </div>
                <div className='pt-5'>
                  <button
                    type="button"
                    onClick={handleOpenNorthwindDemo}
                    className='w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer'
                  >
                    <Sparkles className='w-4 h-4' />
                    <span>Open Northwind Demo</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Files Log Section */}
          <div className={'rounded-2xl p-4 md:p-5 shadow-lg space-y-4 border ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          )}>
            <div className={'flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 ' + (
              isDark ? 'border-slate-800' : 'border-slate-100'
            )}>
              <div>
                <div className='flex items-center gap-2'>
                  <h2 className={'text-base font-bold flex items-center gap-2 ' + (isDark ? 'text-white' : 'text-slate-900')}>
                    <Clock className='w-4 h-4 text-blue-500' />
                    <span>Recent Files Log</span>
                  </h2>
                  <span className={'px-2 py-0.5 rounded-full text-[11px] font-semibold border ' + (
                    isDark ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-200'
                  )}>
                    {recentFiles.length + ' recorded'}
                  </span>
                </div>
                <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                  Maintained in your browser's private local storage. Blank in new incognito browser windows.
                </p>
              </div>

              {recentFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className={'px-3 py-1.5 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer ' + (
                    isDark ? 'bg-slate-800 hover:bg-red-950/40 text-slate-300 hover:text-red-300 border-slate-700 hover:border-red-800/40' : 'bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 border-slate-300 hover:border-red-200'
                  )}
                  title='Delete recent files log from local browser storage'
                >
                  <Trash2 className='w-3.5 h-3.5' />
                  <span>Clear Recent Files Log</span>
                </button>
              )}
            </div>

            {recentFiles.length === 0 ? (
              <div className={'py-12 flex flex-col items-center justify-center text-center space-y-3 rounded-xl border border-dashed ' + (
                isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-300'
              )}>
                <div className={'w-12 h-12 rounded-2xl flex items-center justify-center ' + (
                  isDark ? 'bg-slate-800 text-slate-500' : 'bg-slate-200 text-slate-400'
                )}>
                  <FolderOpen className='w-6 h-6' />
                </div>
                <div className='max-w-sm'>
                  <h4 className={'text-sm font-semibold ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>No Recent Files Recorded</h4>
                  <p className={'text-xs mt-1 leading-relaxed ' + (isDark ? 'text-slate-500' : 'text-slate-400')}>
                    Open a database from Clockie H2 or local disk, or launch the Northwind Demo above to track files here.
                  </p>
                </div>
              </div>
            ) : (
              <div className='overflow-x-auto'>
                <table className='w-full text-left text-xs'>
                  <thead>
                    <tr className={'border-b text-[11px] font-semibold ' + (
                      isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500 bg-slate-50/50'
                    )}>
                      <th className='py-2.5 px-3'>Database File</th>
                      <th className='py-2.5 px-3'>Source</th>
                      <th className='py-2.5 px-3'>Size</th>
                      <th className='py-2.5 px-3'>Last Opened</th>
                      <th className='py-2.5 px-3 text-right'>Actions</th>
                    </tr>
                  </thead>
                  <tbody className={'divide-y ' + (isDark ? 'divide-slate-800/60' : 'divide-slate-200')}>
                    {recentFiles.map((file) => {
                      const isDemo = file.source === 'demo';
                      const isH2 = file.source === 'h2';
                      return (
                        <tr
                          key={file.id}
                          className={'transition group cursor-pointer ' + (isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50')}
                          onClick={() => void handleOpenRecent(file)}
                        >
                          <td className='py-3 px-3'>
                            <div className='flex items-center gap-2.5'>
                              <div className={'w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ' + (
                                isDemo
                                  ? isDark ? 'bg-emerald-600/20 text-emerald-400' : 'bg-emerald-100 text-emerald-600'
                                  : isH2
                                  ? isDark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-100 text-blue-600'
                                  : isDark ? 'bg-emerald-600/20 text-emerald-400' : 'bg-emerald-100 text-emerald-600'
                              )}>
                                {isDemo ? (
                                  <Sparkles className='w-3.5 h-3.5' />
                                ) : isH2 ? (
                                  <Cloud className='w-3.5 h-3.5' />
                                ) : (
                                  <HardDrive className='w-3.5 h-3.5' />
                                )}
                              </div>
                              <div>
                                <span className={'font-semibold block transition ' + (
                                  isDark ? 'text-white group-hover:text-blue-300' : 'text-slate-900 group-hover:text-blue-600'
                                )}>
                                  {file.name}
                                </span>
                                <span className={'text-[11px] font-mono ' + (isDark ? 'text-slate-500' : 'text-slate-400')}>
                                  {file.path || (isH2 ? formatProv(file.provider) : 'Local Disk')}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className='py-3 px-3'>
                            <span className={'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ' + (
                              isDemo
                                ? isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : isH2
                                ? isDark ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' : 'bg-blue-100 text-blue-800 border border-blue-200'
                                : isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            )}>
                              {isDemo ? 'Demo Template' : isH2 ? 'Clockie H2 • ' + formatProv(file.provider) : 'Local Disk'}
                            </span>
                          </td>

                          <td className={'py-3 px-3 font-mono ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                            {file.size ? formatBytes(file.size) : '—'}
                          </td>

                          <td className={'py-3 px-3 whitespace-nowrap ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                            {formatDate(file.lastOpened)}
                          </td>

                          <td className='py-3 px-3 text-right'>
                            <div className='flex items-center justify-end gap-1.5'>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleOpenRecent(file);
                                }}
                                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium text-[11px] transition shadow cursor-pointer"
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleRemoveRecentFile(file.id, e)}
                                className={'p-1 rounded transition cursor-pointer ' + (
                                  isDark ? 'text-slate-500 hover:text-red-400 hover:bg-slate-800' : 'text-slate-400 hover:text-red-600 hover:bg-slate-100'
                                )}
                                title='Remove from recent list'
                              >
                                <Trash2 className='w-3.5 h-3.5' />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ROUTE 2: SAVING */}
      {subTab === 'saving' && (
        <div className="space-y-6">
          <div className={'p-4 rounded-2xl border flex items-center justify-between gap-3 ' + (
            isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
          )}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <div>
                <h3 className="font-bold text-xs text-emerald-500">
                  Storage & Sync Configuration
                </h3>
                <p className={'text-[11px] mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                  Save active databases via Clockie H2 Bridge v1.6 (with live observation & auto-recovery) or standalone local file storage.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Card 1: Clockie H2 Drives */}
            <div className={'rounded-2xl p-5 shadow-lg flex flex-col justify-between border transition ' + (
              !isDbActive
                ? (isDark ? 'bg-slate-900/40 border-slate-800/60 opacity-60' : 'bg-slate-100 border-slate-200 opacity-60')
                : (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm')
            )}>
              <div className="space-y-4">
                <div className={'flex items-center justify-between border-b pb-3 ' + (isDark ? 'border-slate-800/60' : 'border-slate-200')}>
                  <div className="flex items-center gap-3">
                    <div className={'w-10 h-10 rounded-xl flex items-center justify-center ' + (
                      isDark ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30' : 'bg-blue-50 text-blue-700 border border-blue-200'
                    )}>
                      <Cloud className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className={'font-bold text-sm ' + (isDark ? 'text-white' : 'text-slate-900')}>
                        Clockie H2 Drives
                      </h3>
                      <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        pCloud, Google Drive, Dropbox & Local Drive via Bridge v1.6
                      </p>
                    </div>
                  </div>

                  {!isDbActive ? (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-300'
                    )}>
                      No Database Loaded
                    </span>
                  ) : !hasBridgeFile ? (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-300'
                    )}>
                      Not Bound
                    </span>
                  ) : storageMeta.syncStatus === 'dirty' ? (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-red-50 text-red-700 border-red-200'
                    )}>
                      Unsaved
                    </span>
                  ) : (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    )}>
                      Synchronized
                    </span>
                  )}
                </div>

                {!isDbActive ? (
                  <div className="py-4 text-center text-xs italic text-slate-500">
                    No active database loaded in the application.
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div>
                      <span className={'block font-semibold text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Bridge Status:
                      </span>
                      <span className={'font-semibold block mt-0.5 ' + (isBridgeConnected ? 'text-emerald-500' : (isDark ? 'text-slate-500' : 'text-slate-400'))}>
                        {isBridgeConnected ? 'Connected (v1.6)' : 'Disconnected'}
                      </span>
                    </div>

                    <div>
                      <span className={'block font-semibold text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Bound Drive & File Path:
                      </span>
                      <span className={'font-mono font-semibold block truncate mt-0.5 ' + (hasBridgeFile ? 'text-blue-500' : (isDark ? 'text-slate-500' : 'text-slate-400'))}>
                        {hasBridgeFile
                          ? formatProv(bridgeState.activeFile?.provider) + ': ' + bridgeState.activeFile?.relativePath
                          : 'No Clockie H2 file bound yet'}
                      </span>
                    </div>

                    <div>
                      <span className={'block font-semibold text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Auto-Save on Edit:
                      </span>
                      <span className={'font-semibold block mt-0.5 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                        {bridgeState.autoSaveEnabled ? 'Enabled (2.5s debounce)' : 'Disabled (Manual Save)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className={'pt-6 border-t flex items-center gap-2 ' + (isDark ? 'border-slate-800/60' : 'border-slate-200')}>
                <button
                  type="button"
                  disabled={!isDbActive || !hasBridgeFile || isSavingDb}
                  onClick={() => void handleSaveBridgeDirect()}
                  className={'flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ' + (
                    !isDbActive || !hasBridgeFile || isSavingDb
                      ? (isDark ? 'bg-slate-800 text-slate-500 border border-slate-700/50 cursor-not-allowed opacity-50' : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed opacity-50')
                      : 'bg-blue-600 hover:bg-blue-500 text-white shadow-md active:scale-95 cursor-pointer'
                  )}
                >
                  {isSavingDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{isSavingDb ? 'Saving...' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => gaw.navigation.openPlugin('plugin_clockie_h2')}
                  className={'py-2 px-3 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer ' + (
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-blue-400 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-blue-700 border-slate-300'
                  )}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Clockie H2 Drives</span>
                </button>
              </div>
            </div>

            {/* Card 2: Standalone Local Disk Storage */}
            <div className={'rounded-2xl p-5 shadow-lg flex flex-col justify-between border transition ' + (
              !isDbActive
                ? (isDark ? 'bg-slate-900/40 border-slate-800/60 opacity-60' : 'bg-slate-100 border-slate-200 opacity-60')
                : (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm')
            )}>
              <div className="space-y-4">
                <div className={'flex items-center justify-between border-b pb-3 ' + (isDark ? 'border-slate-800/60' : 'border-slate-200')}>
                  <div className="flex items-center gap-3">
                    <div className={'w-10 h-10 rounded-xl flex items-center justify-center ' + (
                      isDark ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    )}>
                      <HardDrive className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className={'font-bold text-sm ' + (isDark ? 'text-white' : 'text-slate-900')}>
                        Local Disk Storage
                      </h3>
                      <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Standalone manual Open & Save on your computer
                      </p>
                    </div>
                  </div>

                  {!isDbActive ? (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-300'
                    )}>
                      No Database Loaded
                    </span>
                  ) : !hasLocalFile ? (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-300'
                    )}>
                      Not Bound
                    </span>
                  ) : storageMeta.syncStatus === 'dirty' ? (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-red-50 text-red-700 border-red-200'
                    )}>
                      Unsaved
                    </span>
                  ) : (
                    <span className={'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (
                      isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    )}>
                      Saved
                    </span>
                  )}
                </div>

                {!isDbActive ? (
                  <div className="py-4 text-center text-xs italic text-slate-500">
                    No active database loaded in the application.
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div>
                      <span className={'block font-semibold text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Local File Handle:
                      </span>
                      <span className={'font-mono font-semibold block truncate mt-0.5 ' + (hasLocalFile ? 'text-emerald-500' : (isDark ? 'text-slate-500' : 'text-slate-400'))}>
                        {hasLocalFile ? (storageMeta.filePath || dbName) : 'No local disk handle bound'}
                      </span>
                    </div>

                    <div>
                      <span className={'block font-semibold text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Save Mode:
                      </span>
                      <span className={'font-semibold block mt-0.5 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                        Manual Save (with pre-save timestamp check)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className={'pt-6 border-t flex items-center gap-2 ' + (isDark ? 'border-slate-800/60' : 'border-slate-200')}>
                <button
                  type="button"
                  disabled={!isDbActive || !hasLocalFile || isSavingDb}
                  onClick={() => void handleSaveLocalDirect()}
                  className={'flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ' + (
                    !isDbActive || !hasLocalFile || isSavingDb
                      ? (isDark ? 'bg-slate-800 text-slate-500 border border-slate-700/50 cursor-not-allowed opacity-50' : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed opacity-50')
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md active:scale-95 cursor-pointer'
                  )}
                >
                  {isSavingDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{isSavingDb ? 'Saving...' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => gaw.navigation.openPlugin('plugin_local_storage')}
                  className={'py-2 px-3 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer ' + (
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-emerald-700 border-slate-300'
                  )}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Local Storage</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Recent Files Log */}
      {showClearConfirm && (
        <div
          onClick={() => setShowClearConfirm(false)}
          className='fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4'
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={'max-w-md w-full rounded-2xl p-6 shadow-2xl space-y-4 border ' + (
              isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            )}
          >
            <div className='flex items-center gap-3'>
              <div className={'w-10 h-10 rounded-xl flex items-center justify-center text-red-500 ' + (
                isDark ? 'bg-red-600/20 border border-red-500/30' : 'bg-red-50 border border-red-200'
              )}>
                <Trash2 className='w-5 h-5' />
              </div>
              <div>
                <h3 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>Clear Recent Files Log?</h3>
                <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>This action is safe and non-destructive.</p>
              </div>
            </div>

            <div className={'p-3.5 border rounded-xl text-xs space-y-2 ' + (
              isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            )}>
              <p className="font-semibold text-emerald-500">Non-Destructive Guarantee:</p>
              <p className='leading-relaxed'>
                Clearing the log removes only your session history from this browser's local storage.
              </p>
            </div>

            <div className='flex items-center justify-end gap-2 pt-2'>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className={'px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ' + (
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                )}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearRecentFiles}
                className='px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow transition active:scale-95 cursor-pointer'
              >
                Clear Log
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
`;

export const DEFAULT_HEADER_NAVBAR_PLUGIN_CODE = `import React, { useState, useEffect, useMemo } from 'react';
import * as LucideIcons from 'lucide-react';

export default function HeaderNavbarPlugin({ gaw }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const forceUpdate = () => setTick(t => t + 1);
    const u1 = gaw.eventBus?.on('theme_changed', forceUpdate);
    const u2 = gaw.eventBus?.on('view_changed', forceUpdate);
    const u3 = gaw.eventBus?.on('mode_changed', forceUpdate);
    const u4 = gaw.eventBus?.on('settings_changed', forceUpdate);
    const u5 = gaw.eventBus?.on('db_changed', forceUpdate);
    return () => { u1?.(); u2?.(); u3?.(); u4?.(); u5?.(); };
  }, [gaw.eventBus]);

  const currentTheme = gaw.theme || 'vs-dark';
  const isDark = currentTheme === 'vs-dark';
  const mode = gaw.mode === 'app' ? 'app' : 'ide';
  const activeRoute = gaw.activeRoute || 'file';
  const activeView = gaw.activeView || '';

  const appName = gaw.appName || 'New App';
  const appDescription = gaw.appDescription || '';

  const brandTitle = mode === 'app' ? (appName || 'App') : 'Gawkyy';
  const brandSubtitle = mode === 'app' ? appDescription : 'Generic Application Wrapper';

  // Include tick so userPlugins recomputes whenever db_changed or settings_changed fires
  const userPlugins = useMemo(() => {
    try {
      const all = gaw.plugins?.getAll() || [];
      return all.filter(p => !p.is_system && !p.isSystem && p.enabled === 1);
    } catch (e) {
      return [];
    }
  }, [gaw.plugins, gaw.plugins?.getAll, tick]);

  const devNavItems = [];

  const appNavItems = useMemo(() => {
    const items = [];
    if (userPlugins.length === 1) {
      items.push({ id: 'plugin:' + userPlugins[0].id, label: userPlugins[0].name, icon: 'Sparkles', isView: true });
    } else if (userPlugins.length > 1) {
      userPlugins.forEach(p => items.push({ id: 'plugin:' + p.id, label: p.name, icon: 'Sparkles', isView: true }));
    }
    return items;
  }, [userPlugins]);

  const navItems = mode === 'app' ? appNavItems : devNavItems;

  const handleNavClick = (item) => {
    if (item.isView) {
      gaw.navigation?.selectView(item.id);
    } else if (item.id === 'file') {
      if (mode === 'app') {
        gaw.navigation?.selectView('app_hub');
      } else {
        gaw.navigation?.setMode?.('ide');
      }
    } else if (item.id === 'help') {
      gaw.navigation?.selectView('plugin:plugin_help');
    } else if (item.id === 'database') {
      gaw.navigation?.selectView('plugin:plugin_database_management');
    } else if (item.id === 'plugins') {
      gaw.navigation?.selectView('plugin:plugin_manager');
    } else {
      gaw.navigation?.navigate(item.id);
    }
  };

  const renderIcon = (name) => {
    const IconComp = LucideIcons[name] || LucideIcons.Sparkles;
    return <IconComp className="w-3.5 h-3.5" />;
  };

  return (
    <header className={'w-full h-full flex flex-wrap items-center justify-between px-3 py-2 border-b select-text transition-colors ' + (
      isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800 shadow-sm'
    )}>
      {/* Brand & App Launcher */}
      <div className="flex items-center gap-3">
        <div
          className="flex items-center gap-2.5 cursor-pointer"
          onClick={() => handleNavClick({ id: 'file' })}
          title={mode === 'app' ? 'Open App Components Hub' : 'Open IDE Mode'}
        >
          <div className="w-7 h-7 rounded-lg overflow-hidden ring-1 ring-sky-400/50 bg-slate-900 flex items-center justify-center p-0.5 flex-shrink-0">
            <img src="/gawkyy-cat-256x256.png" alt="Gawkyy Logo" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col">
            <span className={'text-xs font-bold leading-tight flex items-center gap-1.5 ' + (isDark ? 'text-white' : 'text-slate-900')}>
              {brandTitle}
              <span className={'text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded border ' + (
                mode === 'ide'
                  ? (isDark ? 'bg-blue-500/15 border-blue-400/40 text-blue-300' : 'bg-blue-50 border-blue-300 text-blue-700')
                  : (isDark ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-700')
              )}>
                {mode === 'ide' ? 'IDE' : 'App'}
              </span>
            </span>
            {brandSubtitle && (
              <span className={'text-[10px] truncate max-w-[180px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                {brandSubtitle}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-1 overflow-x-auto py-1">
        {navItems.map((item) => {
          const isActive = item.isView
            ? activeView === item.id
            : (
                item.id === 'file'
                  ? (
                      activeRoute === 'file' ||
                      activeView === 'file' ||
                      activeView === 'plugin:plugin_file_manager' ||
                      activeView === 'plugin:plugin_local_storage' ||
                      activeView === 'plugin:plugin_clockie_h2' ||
                      activeView.startsWith('table:') ||
                      activeView.startsWith('query:') ||
                      activeView.startsWith('report:') ||
                      activeView === 'spreadsheet' ||
                      activeView === 'ide'
                    )
                  : item.id === 'database'
                  ? (activeRoute === 'database' || activeView === 'plugin:plugin_database_management')
                  : item.id === 'help'
                  ? (activeRoute === 'help' || activeView === 'plugin:plugin_help')
                  : item.id === 'plugins'
                  ? (
                      activeRoute === 'plugins' &&
                      activeView !== 'plugin:plugin_file_manager' &&
                      activeView !== 'plugin:plugin_local_storage' &&
                      activeView !== 'plugin:plugin_clockie_h2' &&
                      activeView !== 'plugin:plugin_database_management' &&
                      activeView !== 'plugin:plugin_help'
                    )
                  : activeRoute === item.id
              );
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item)}
              className={'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer active:scale-95 ' + (
                isActive
                  ? (isDark ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30' : 'bg-blue-600 text-white shadow-sm')
                  : (isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800/80' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100')
              )}
            >
              {renderIcon(item.icon)}
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Controls: Mode Toggle, Theme Toggle, Settings */}
      <div className="flex items-center gap-2">
        {/* IDE / App Mode Switcher */}
        <div className={'flex items-center p-0.5 rounded-lg border text-[11px] font-medium ' + (
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
        )}>
          <button
            onClick={() => gaw.navigation?.setMode('ide')}
            title="Switch to IDE Mode (Ctrl+Shift+F)"
            className={'px-2 py-0.5 rounded-md transition cursor-pointer ' + (
              mode === 'ide'
                ? 'bg-blue-600 text-white font-bold shadow'
                : (isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900')
            )}
          >
            IDE Mode
          </button>
          <button
            onClick={() => gaw.navigation?.setMode('app')}
            title="Switch to App Mode (Ctrl+Shift+F)"
            className={'px-2 py-0.5 rounded-md transition cursor-pointer ' + (
              mode === 'app'
                ? 'bg-emerald-600 text-white font-bold shadow'
                : (isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900')
            )}
          >
            App Mode
          </button>
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={() => gaw.navigation?.toggleTheme()}
          className={'p-1.5 rounded-lg border transition active:scale-95 ' + (
            isDark ? 'bg-slate-900 border-slate-800 text-red-400 hover:bg-slate-800' : 'bg-slate-100 border-slate-200 text-blue-600 hover:bg-slate-200'
          )}
          title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {isDark ? <LucideIcons.Sun className="w-4 h-4" /> : <LucideIcons.Moon className="w-4 h-4" />}
        </button>

        {/* Settings Modal Trigger */}
        <button
          onClick={() => gaw.navigation?.openSettings()}
          className={'p-1.5 rounded-lg border transition active:scale-95 ' + (
            isDark ? 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800' : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
          )}
          title="Open Settings"
        >
          <LucideIcons.Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
`;

export const DEFAULT_COMPONENTS_LIST_PLUGIN_CODE = `import React, { useState, useEffect, useMemo } from 'react';
import * as LucideIcons from 'lucide-react';

export default function ComponentsListPlugin({ gaw }) {
  const [tick, setTick] = useState(0);
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState({
    plugins: false,
    tables: false,
    views: false,
    queries: false,
    reports: false,
    tools: false,
  });

  useEffect(() => {
    const forceUpdate = () => setTick(t => t + 1);
    const u1 = gaw.eventBus?.on('db_changed', forceUpdate);
    const u2 = gaw.eventBus?.on('view_changed', forceUpdate);
    const u3 = gaw.eventBus?.on('theme_changed', forceUpdate);
    
    // Subscribe to SQLiteEngine directly for instant updates when a new database is loaded
    let unsubEngine;
    try {
      if (typeof window !== 'undefined' && window.SQLiteEngine) {
        unsubEngine = window.SQLiteEngine.getInstance().subscribe(forceUpdate);
      }
    } catch (e) {}

    return () => {
      u1?.(); u2?.(); u3?.();
      unsubEngine?.();
    };
  }, [gaw.eventBus]);

  const isDark = (gaw.theme || 'vs-dark') === 'vs-dark';
  const activeView = gaw.activeView || '';

  // Include tick so cached lists refresh immediately after SQLite mutations or database loads
  const schemas = useMemo(() => {
    try {
      if (gaw.workspace?.getTables) return gaw.workspace.getTables();
      return [];
    } catch (e) {
      return [];
    }
  }, [gaw.workspace, gaw.db, tick]);

  const queries = useMemo(() => {
    try {
      return gaw.workspace?.getQueries() || [];
    } catch (e) {
      return [];
    }
  }, [gaw.workspace, gaw.db, tick]);

  const reports = useMemo(() => {
    try {
      return gaw.workspace?.getReports() || [];
    } catch (e) {
      return [];
    }
  }, [gaw.workspace, gaw.db, tick]);

  const plugins = useMemo(() => {
    try {
      return gaw.plugins?.getAll() || [];
    } catch (e) {
      return [];
    }
  }, [gaw.plugins, tick]);

  const GAWKYY_SYSTEM_TABLES = new Set([
    't_gaw_settings',
    't_gaw_plugins',
    't_gaw_sql_queries',
    't_gaw_reports',
    't_gaw_ext_settings',
    't_gaw_ext_plugins',
    't_gaw_ext_sql_queries',
    't_gaw_ext_reports',
    't_settings',
    't_plugins',
    't_sql_queries',
    't_reports',
  ]);
  const isGawkyySystemItem = (itemOrName) => {
    if (!itemOrName) return false;
    if (typeof itemOrName === 'object' && itemOrName.isSystem) return true;
    const rawName = typeof itemOrName === 'string' ? itemOrName : itemOrName.name;
    if (!rawName) return false;
    const lower = String(rawName).toLowerCase();
    return GAWKYY_SYSTEM_TABLES.has(lower) || lower.startsWith('t_gaw_') || lower.startsWith('sqlite_');
  };

  const userTables = useMemo(() => [...schemas].filter(t => t.type !== 'view' && !isGawkyySystemItem(t)).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [schemas]);
  const userViews = useMemo(() => [...schemas].filter(t => t.type === 'view' && !isGawkyySystemItem(t)).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [schemas]);

  const systemTables = useMemo(() => [...schemas].filter(t => t.type !== 'view' && isGawkyySystemItem(t)).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [schemas]);
  const systemViews = useMemo(() => [...schemas].filter(t => t.type === 'view' && isGawkyySystemItem(t)).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [schemas]);

  const userPlugins = useMemo(() => [...plugins].filter(p => !p.is_system && !p.isSystem).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [plugins]);
  const systemPlugins = useMemo(() => [...plugins].filter(p => p.is_system || p.isSystem).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [plugins]);

  const toggleSection = (sec) => {
    setCollapsed(prev => ({ ...prev, [sec]: !prev[sec] }));
  };

  const filterSearch = (item) => {
    if (!search.trim()) return true;
    const name = item.name || item.id || '';
    return name.toLowerCase().includes(search.toLowerCase());
  };

  const filteredUserTables = userTables.filter(filterSearch);
  const filteredUserViews = userViews.filter(filterSearch);
  const filteredSystemTables = systemTables.filter(filterSearch);
  const filteredSystemViews = systemViews.filter(filterSearch);
  const filteredQueries = queries.filter(filterSearch);
  const filteredReports = reports.filter(filterSearch);
  const filteredUserPlugins = userPlugins.filter(filterSearch);
  const filteredSystemPlugins = systemPlugins.filter(filterSearch);

  return (
    <aside className={'w-full h-full flex flex-col overflow-hidden border-r select-text font-sans text-xs ' + (
      isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
    )}>
      {/* Search Header */}
      <div className={'p-2.5 border-b flex items-center justify-between gap-2 ' + (isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-white')}>
        <div className={'relative flex-1 flex items-center rounded-lg border px-2 py-1 ' + (
          isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-100 border-slate-300 text-slate-800'
        )}>
          <LucideIcons.Search className="w-3.5 h-3.5 text-slate-400 mr-1.5 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search components..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-xs focus:outline-none"
          />
        </div>
        <button
          onClick={() => gaw.workspace?.toggleSidebar()}
          className={'p-1 rounded transition ' + (isDark ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600')}
          title="Collapse Sidebar"
        >
          <LucideIcons.X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Components List Container */}
      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {/* Section 1: User Database Tables (Green Color Scheme) */}
        <div>
          <div
            onClick={() => toggleSection('tables')}
            className={'flex items-center justify-between px-2 py-1 rounded cursor-pointer font-bold text-[10px] tracking-wider transition ' + (
              isDark ? 'text-emerald-400 hover:bg-slate-900' : 'text-emerald-700 hover:bg-slate-100'
            )}
          >
            <div className="flex items-center gap-1.5">
              {collapsed.tables ? <LucideIcons.ChevronRight className="w-3 h-3" /> : <LucideIcons.ChevronDown className="w-3 h-3" />}
              <span>User Tables ({filteredUserTables.length})</span>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); gaw.workspace?.newTable(); }}
              className="text-emerald-500 hover:text-emerald-400 font-normal normal-case text-[11px] flex items-center gap-0.5"
            >
              <LucideIcons.Plus className="w-3 h-3" /> New
            </button>
          </div>

          {!collapsed.tables && (
            <div className="mt-1 space-y-0.5 pl-2">
              {filteredUserTables.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-slate-500 italic">No user tables</div>
              ) : (
                filteredUserTables.map((t) => {
                  const isActive = activeView === 'table:' + t.name;
                  return (
                    <button
                      key={t.name}
                      onClick={() => gaw.navigation?.selectView('table:' + t.name)}
                      className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                        isActive
                          ? (isDark ? 'bg-emerald-900/40 text-emerald-300 font-semibold border border-emerald-700/50' : 'bg-emerald-100 text-emerald-900 font-semibold')
                          : (isDark ? 'hover:bg-slate-900 text-slate-200' : 'hover:bg-emerald-50/70 text-slate-800')
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <LucideIcons.Table className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span className="truncate">{t.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] px-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-medium">
                          User
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{t.columns?.length || 0}c</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Section 2: User Views (Green Color Scheme) */}
        <div>
          <div
            onClick={() => toggleSection('views')}
            className={'flex items-center justify-between px-2 py-1 rounded cursor-pointer font-bold text-[10px] tracking-wider transition ' + (
              isDark ? 'text-emerald-400 hover:bg-slate-900' : 'text-emerald-700 hover:bg-slate-100'
            )}
          >
            <div className="flex items-center gap-1.5">
              {collapsed.views ? <LucideIcons.ChevronRight className="w-3 h-3" /> : <LucideIcons.ChevronDown className="w-3 h-3" />}
              <span>User Views ({filteredUserViews.length})</span>
            </div>
          </div>

          {!collapsed.views && (
            <div className="mt-1 space-y-0.5 pl-2">
              {filteredUserViews.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-slate-500 italic">No user views</div>
              ) : (
                filteredUserViews.map((v) => {
                  const isActive = activeView === 'table:' + v.name;
                  return (
                    <button
                      key={v.name}
                      onClick={() => gaw.navigation?.selectView('table:' + v.name)}
                      className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                        isActive
                          ? (isDark ? 'bg-emerald-900/40 text-emerald-300 font-semibold border border-emerald-700/50' : 'bg-emerald-100 text-emerald-900 font-semibold')
                          : (isDark ? 'hover:bg-slate-900 text-slate-200' : 'hover:bg-emerald-50/70 text-slate-800')
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <LucideIcons.Eye className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span className="truncate">{v.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] px-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-medium">
                          View
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{v.columns?.length || 0}c</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Section 3: User Saved Queries (Green Color Scheme) */}
        <div>
          <div
            onClick={() => toggleSection('queries')}
            className={'flex items-center justify-between px-2 py-1 rounded cursor-pointer font-bold text-[10px] tracking-wider transition ' + (
              isDark ? 'text-emerald-400 hover:bg-slate-900' : 'text-emerald-700 hover:bg-slate-100'
            )}
          >
            <div className="flex items-center gap-1.5">
              {collapsed.queries ? <LucideIcons.ChevronRight className="w-3 h-3" /> : <LucideIcons.ChevronDown className="w-3 h-3" />}
              <span>Saved Queries ({filteredQueries.length})</span>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); gaw.workspace?.newQuery(); }}
              className="text-emerald-500 hover:text-emerald-400 font-normal normal-case text-[11px] flex items-center gap-0.5"
            >
              <LucideIcons.Plus className="w-3 h-3" /> New
            </button>
          </div>

          {!collapsed.queries && (
            <div className="mt-1 space-y-0.5 pl-2">
              {filteredQueries.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-slate-500 italic">No saved queries</div>
              ) : (
                filteredQueries.map((q) => {
                  const isActive = activeView === 'query:' + q.id;
                  return (
                    <button
                      key={q.id}
                      onClick={() => gaw.navigation?.selectView('query:' + q.id)}
                      className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                        isActive
                          ? (isDark ? 'bg-emerald-900/40 text-emerald-300 font-semibold border border-emerald-700/50' : 'bg-emerald-100 text-emerald-900 font-semibold')
                          : (isDark ? 'hover:bg-slate-900 text-slate-200' : 'hover:bg-emerald-50/70 text-slate-800')
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <LucideIcons.FileCode className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span className="truncate">{q.name}</span>
                      </div>
                      <span className="text-[9px] px-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-medium">
                        User
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Section 4: Custom Reports & Views (Green Color Scheme) */}
        {filteredReports.length > 0 && (
          <div>
            <div
              onClick={() => toggleSection('reports')}
              className={'flex items-center justify-between px-2 py-1 rounded cursor-pointer font-bold text-[10px] tracking-wider transition ' + (
                isDark ? 'text-emerald-400 hover:bg-slate-900' : 'text-emerald-700 hover:bg-slate-100'
              )}
            >
              <div className="flex items-center gap-1.5">
                {collapsed.reports ? <LucideIcons.ChevronRight className="w-3 h-3" /> : <LucideIcons.ChevronDown className="w-3 h-3" />}
                <span>Custom Reports ({filteredReports.length})</span>
              </div>
            </div>

            {!collapsed.reports && (
              <div className="mt-1 space-y-0.5 pl-2">
                {filteredReports.map((r) => {
                  const isActive = activeView === 'report:' + r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => gaw.navigation?.selectView('report:' + r.id)}
                      className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                        isActive
                          ? (isDark ? 'bg-emerald-900/40 text-emerald-300 font-semibold border border-emerald-700/50' : 'bg-emerald-100 text-emerald-900 font-semibold')
                          : (isDark ? 'hover:bg-slate-900 text-slate-200' : 'hover:bg-emerald-50/70 text-slate-800')
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <LucideIcons.FileText className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span className="truncate">{r.name}</span>
                      </div>
                      <span className="text-[9px] px-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-medium">
                        User
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Section 5: User Plugins (Green Color Scheme) */}
        {filteredUserPlugins.length > 0 && (
          <div>
            <div
              className={'flex items-center justify-between px-2 py-1 font-bold text-[10px] tracking-wider ' + (
                isDark ? 'text-emerald-400' : 'text-emerald-700'
              )}
            >
              <span>User Micro-Apps ({filteredUserPlugins.length})</span>
            </div>
            <div className="mt-1 space-y-0.5 pl-2">
              {filteredUserPlugins.map((p) => {
                const isActive = activeView === 'plugin:' + p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => gaw.navigation?.openPlugin(p.id)}
                    className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                      isActive
                        ? (isDark ? 'bg-emerald-900/40 text-emerald-300 font-semibold border border-emerald-700/50' : 'bg-emerald-100 text-emerald-900 font-semibold')
                        : (isDark ? 'hover:bg-slate-900 text-slate-200' : 'hover:bg-emerald-50/70 text-slate-800')
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <LucideIcons.Puzzle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </div>
                    <span className="text-[9px] px-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-medium">
                      User
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Section 6: System Tables, Views & Plugins (Blue Color Scheme) */}
        <div>
          <div
            onClick={() => toggleSection('plugins')}
            className={'flex items-center justify-between px-2 py-1 rounded cursor-pointer font-bold text-[10px] tracking-wider transition ' + (
              isDark ? 'text-blue-400 hover:bg-slate-900' : 'text-blue-700 hover:bg-slate-100'
            )}
          >
            <div className="flex items-center gap-1.5">
              {collapsed.plugins ? <LucideIcons.ChevronRight className="w-3 h-3" /> : <LucideIcons.ChevronDown className="w-3 h-3" />}
              <span>System Items & Plugins ({filteredSystemPlugins.length + filteredSystemTables.length + filteredSystemViews.length})</span>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); gaw.plugins?.openAddModal(); }}
              className="text-blue-400 hover:text-blue-300 font-normal normal-case text-[11px] flex items-center gap-0.5"
            >
              <LucideIcons.Plus className="w-3 h-3" /> Add
            </button>
          </div>

          {!collapsed.plugins && (
            <div className="mt-1 space-y-0.5 pl-2">
              {/* System Plugins */}
              {filteredSystemPlugins.map((p) => {
                const isActive = activeView === 'plugin:' + p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => gaw.navigation?.openPlugin(p.id)}
                    className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                      isActive
                        ? (isDark ? 'bg-blue-600/30 text-blue-300 font-semibold border border-blue-500/30' : 'bg-blue-100 text-blue-900 font-semibold')
                        : (isDark ? 'hover:bg-slate-900 text-slate-300' : 'hover:bg-slate-200/70 text-slate-700')
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <LucideIcons.Puzzle className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </div>
                    <span className="text-[9px] px-1 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">Sys</span>
                  </button>
                );
              })}

              {/* System Tables */}
              {filteredSystemTables.map((t) => {
                const isActive = activeView === 'table:' + t.name;
                return (
                  <button
                    key={t.name}
                    onClick={() => gaw.navigation?.selectView('table:' + t.name)}
                    className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                      isActive
                        ? (isDark ? 'bg-blue-600/30 text-blue-300 font-semibold border border-blue-500/30' : 'bg-blue-100 text-blue-900 font-semibold')
                        : (isDark ? 'hover:bg-slate-900 text-slate-300' : 'hover:bg-slate-200/70 text-slate-700')
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <LucideIcons.Table className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                      <span className="truncate">{t.name}</span>
                    </div>
                    <span className="text-[9px] px-1 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">Sys</span>
                  </button>
                );
              })}

              {/* System Views */}
              {filteredSystemViews.map((v) => {
                const isActive = activeView === 'table:' + v.name;
                return (
                  <button
                    key={v.name}
                    onClick={() => gaw.navigation?.selectView('table:' + v.name)}
                    className={'w-full text-left px-2 py-1 rounded flex items-center justify-between transition ' + (
                      isActive
                        ? (isDark ? 'bg-blue-600/30 text-blue-300 font-semibold border border-blue-500/30' : 'bg-blue-100 text-blue-900 font-semibold')
                        : (isDark ? 'hover:bg-slate-900 text-slate-300' : 'hover:bg-slate-200/70 text-slate-700')
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <LucideIcons.Eye className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                      <span className="truncate">{v.name}</span>
                    </div>
                    <span className="text-[9px] px-1 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">Sys</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 6: Tools & Workspace */}
        <div>
          <div
            onClick={() => toggleSection('tools')}
            className={'flex items-center justify-between px-2 py-1 rounded cursor-pointer font-bold text-[10px] tracking-wider transition ' + (
              isDark ? 'text-slate-400 hover:bg-slate-900' : 'text-slate-500 hover:bg-slate-100'
            )}
          >
            <div className="flex items-center gap-1.5">
              {collapsed.tools ? <LucideIcons.ChevronRight className="w-3 h-3" /> : <LucideIcons.ChevronDown className="w-3 h-3" />}
              <span>Tools & Workspace</span>
            </div>
          </div>

          {!collapsed.tools && (
            <div className="mt-1 space-y-0.5 pl-2">
              <button
                onClick={() => gaw.navigation?.openIDE()}
                className={'w-full text-left px-2 py-1 rounded flex items-center gap-2 transition ' + (
                  activeView === 'ide'
                    ? (isDark ? 'bg-blue-600/30 text-blue-300 font-semibold' : 'bg-blue-100 text-blue-900 font-semibold')
                    : (isDark ? 'hover:bg-slate-900 text-slate-300' : 'hover:bg-slate-200/70 text-slate-700')
                )}
              >
                <LucideIcons.FileCode className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                <span>Monaco Code IDE</span>
              </button>

              <button
                onClick={() => gaw.navigation?.openSpreadsheet()}
                className={'w-full text-left px-2 py-1 rounded flex items-center gap-2 transition ' + (
                  activeView === 'spreadsheet'
                    ? (isDark ? 'bg-emerald-600/30 text-emerald-300 font-semibold' : 'bg-emerald-100 text-emerald-900 font-semibold')
                    : (isDark ? 'hover:bg-slate-900 text-slate-300' : 'hover:bg-slate-200/70 text-slate-700')
                )}
              >
                <LucideIcons.FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                <span>Spreadsheet Studio</span>
              </button>

              <button
                onClick={() => gaw.navigation?.openAI()}
                className={'w-full text-left px-2 py-1 rounded flex items-center gap-2 transition ' + (
                  isDark ? 'hover:bg-slate-900 text-sky-400' : 'hover:bg-slate-200/70 text-blue-700'
                )}
              >
                <LucideIcons.Sparkles className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />
                <span>AI Spec and API Reference</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
`;

export const DEFAULT_FOOTER_STATUS_PLUGIN_CODE = `import React, { useState, useEffect } from 'react';
import * as LucideIcons from 'lucide-react';

export default function FooterStatusPlugin({ gaw }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const forceUpdate = () => setTick(t => t + 1);
    const u1 = gaw.eventBus?.on('db_changed', forceUpdate);
    const u2 = gaw.eventBus?.on('theme_changed', forceUpdate);
    const u3 = gaw.eventBus?.on('storage_changed', forceUpdate);
    const u4 = gaw.bridge?.subscribe?.(forceUpdate);
    return () => { u1?.(); u2?.(); u3?.(); u4?.(); };
  }, [gaw.eventBus, gaw.bridge]);

  const isDark = (gaw.theme || 'vs-dark') === 'vs-dark';
  const meta = gaw.storage?.getMetadata() || { fileName: 'new_database.sqlite', fileSize: 0, syncStatus: 'saved' };
  const bridge = gaw.bridge?.getState?.();

  const tableCount = gaw.workspace?.getTables()?.length || 0;
  const pluginCount = gaw.plugins?.getAll()?.length || 0;

  return (
    <footer className={'w-full h-full flex flex-wrap items-center justify-between px-3 py-1 border-t text-[11px] font-mono overflow-hidden ' + (
      isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-300 text-slate-600'
    )}>
      {/* Left Diagnostics */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-sky-400 font-semibold">
          <LucideIcons.Database className="w-3.5 h-3.5" />
          <span>SQLite Wasm</span>
        </div>

        <div className={'flex items-center gap-1 ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
          <LucideIcons.HardDrive className="w-3 h-3 text-slate-500" />
          <span className={'font-semibold ' + (isDark ? 'text-white' : 'text-slate-900')}>{meta.fileName}</span>
          <span className="text-slate-500">({(meta.fileSize / 1024).toFixed(1)} KB)</span>
        </div>

        <div className={'hidden sm:flex items-center gap-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
          <span>{tableCount} tables</span>
          <span>•</span>
          <span>{pluginCount} plugins</span>
        </div>
      </div>

      {/* Center: Switch to IDE Mode */}
      <button
        onClick={() => gaw.navigation?.setMode('ide')}
        className={'flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-sans font-semibold transition border cursor-pointer active:scale-95 ' + (
          isDark ? 'bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border-blue-500/40 hover:text-white' : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-300'
        )}
        title="Switch to IDE Mode (Ctrl+Shift+F)"
      >
        <LucideIcons.Code2 className="w-3.5 h-3.5 text-blue-400" />
        <span>IDE Mode (Ctrl+Shift+F)</span>
      </button>

      {/* Right Sync Diagnostics */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => gaw.navigation?.openPlugin('plugin_clockie_h2')}
          className={'flex items-center gap-1 transition cursor-pointer ' + (isDark ? 'hover:text-white' : 'hover:text-slate-900')}
          title="Open Clockie H2 Drives"
        >
          <LucideIcons.Cloud className={'w-3 h-3 ' + (bridge?.status === 'connected' ? 'text-emerald-400' : 'text-slate-500')} />
          <span>
            {bridge?.activeFile
              ? 'H2: ' + bridge.activeFile.provider + (bridge.activeFile.observationId ? ' (Live)' : '')
              : bridge?.status === 'connected'
              ? 'Clockie H2 Ready'
              : 'Local Mode'}
          </span>
        </button>

        <div className="flex items-center gap-1">
          {meta.syncStatus === 'dirty' ? (
            <span className="inline-flex items-center gap-1 text-red-400 font-bold" title="Unsaved user modifications">
              <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
              Unsaved
            </span>
          ) : meta.syncStatus === 'saving' ? (
            <span className="inline-flex items-center gap-1 text-sky-400 font-semibold" title="Saving database">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              Saving
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium" title="Saved">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Saved
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
`;

export const DEFAULT_SETTINGS_PLUGIN_CODE = `/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useRef): https://react.dev/reference/react
 * - Monaco Editor Options: https://microsoft.github.io/monaco-editor/docs.html#interfaces/editor.IStandaloneEditorConstructionOptions.html
 * - File API & Blob (MDN): https://developer.mozilla.org/en-US/docs/Web/API/File
 * - Lucide Icons: https://lucide.dev/guide/packages/lucide-react
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  AppWindow,
  Check,
  Moon,
  Sun,
  Database,
  PanelLeft,
  Bug,
  Code2,
  Keyboard,
  Sliders,
  Download,
  Upload,
  RotateCcw,
  Wrench,
  AlertCircle,
  Cloud,
  Layout,
  X,
} from 'lucide-react';

const SECTION_LABELS = {
  appearance: 'Appearance & Theme',
  editor: 'Monaco Editor',
  layout: 'IDE Layout',
  shortcuts: 'Keyboard Shortcuts',
  diagnostics: 'Startup Diagnostics',
  toolbars: 'Custom Toolbars',
};

export default function SettingsPlugin({ gaw }) {
  // Default to Builder Preferences when working in IDE Mode, or App Preferences in App Mode
  const [activeTab, setActiveTab] = useState(() => {
    const pending = gaw?.preferencesPendingTab;
    if (pending === 'app' || pending === 'builder') return pending;
    return gaw?.mode === 'app' ? 'app' : 'builder';
  });

  // --- App Preferences State (persisted in SQLite t_gaw_settings, specific to the current app) ---
  const [appName, setAppName] = useState('');
  const [appDescription, setAppDescription] = useState('');
  const [initialPlugin, setInitialPlugin] = useState('main');
  const [savedAppSuccess, setSavedAppSuccess] = useState(false);
  const savedAppTimerRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    gaw.workspace?.isSidebarOpen ? gaw.workspace.isSidebarOpen() : false
  );
  const [appLayoutDims, setAppLayoutDims] = useState(() => {
    if (gaw.preferences?.getAppLayoutDimensions) {
      return gaw.preferences.getAppLayoutDimensions();
    }
    return { topHeight: 96, bottomHeight: 28, leftWidth: 280, rightWidth: 300 };
  });

  // Safe localStorage wrappers so private browsing, strict browser policies, or full quota never crash the Preferences UI
  const safeGetStorage = (key) => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  };
  const safeSetStorage = (key, value) => {
    try {
      if (typeof window !== 'undefined') localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota or private-mode access errors
    }
  };

  // --- Builder Preferences State (persisted in browser localStorage across all apps) ---
  const [currentTheme, setCurrentTheme] = useState(() => {
    const stored = safeGetStorage('gaw_theme');
    if (stored === 'vs-light' || stored === 'vs-dark') return stored;
    return gaw.theme || 'vs-dark';
  });

  const [editorFontSize, setEditorFontSize] = useState(() => {
    const parsed = Number(safeGetStorage('gaw_editor_font_size'));
    if ([12, 13, 14, 16].includes(parsed)) return parsed;
    return 13;
  });

  const [editorTabSize, setEditorTabSize] = useState(() => {
    const parsed = Number(safeGetStorage('gaw_editor_tab_size'));
    if (parsed === 2 || parsed === 4) return parsed;
    return 2;
  });

  const [formatOnSave, setFormatOnSave] = useState(() => {
    return safeGetStorage('gaw_format_on_save') !== 'false';
  });

  const [showMinimap, setShowMinimap] = useState(() => {
    return safeGetStorage('gaw_editor_minimap') === 'true';
  });

  const [defaultCodeView, setDefaultCodeView] = useState(() => {
    return safeGetStorage('gaw_default_code_view') !== 'false';
  });

  const [ideSidebarWidth, setIdeSidebarWidth] = useState(() => {
    const parsed = Number(safeGetStorage('gaw_ide_sidebar_width'));
    if (Number.isFinite(parsed) && parsed >= 180 && parsed <= 650) return Math.round(parsed);
    return 260;
  });

  const [isDebugEnabled, setIsDebugEnabled] = useState(() => {
    const val = safeGetStorage('gaw_debugging_enabled');
    if (val === null) return true;
    return val === 'true';
  });

  const [customShortcutCount, setCustomShortcutCount] = useState(() => {
    const overrides = gaw.shortcuts?.getCustomOverrides?.() || {};
    return Object.keys(overrides).length;
  });

  // --- Builder Preferences JSON Import Preview State ---
  const fileInputRef = useRef(null);
  const [importError, setImportError] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [selectedImportSections, setSelectedImportSections] = useState({});

  const refreshBuilderPrefsFromStorage = () => {
    if (typeof window === 'undefined') return;
    const storedTheme = safeGetStorage('gaw_theme');
    if (storedTheme === 'vs-light' || storedTheme === 'vs-dark') setCurrentTheme(storedTheme);

    const fSize = Number(safeGetStorage('gaw_editor_font_size'));
    setEditorFontSize([12, 13, 14, 16].includes(fSize) ? fSize : 13);

    const tSize = Number(safeGetStorage('gaw_editor_tab_size'));
    setEditorTabSize(tSize === 4 ? 4 : 2);

    setFormatOnSave(safeGetStorage('gaw_format_on_save') !== 'false');
    setShowMinimap(safeGetStorage('gaw_editor_minimap') === 'true');
    setDefaultCodeView(safeGetStorage('gaw_default_code_view') !== 'false');

    const sWidth = Number(safeGetStorage('gaw_ide_sidebar_width'));
    setIdeSidebarWidth(Number.isFinite(sWidth) && sWidth >= 180 && sWidth <= 650 ? Math.round(sWidth) : 260);

    const dbg = safeGetStorage('gaw_debugging_enabled');
    setIsDebugEnabled(dbg === null ? true : dbg === 'true');

    const overrides = gaw.shortcuts?.getCustomOverrides?.() || {};
    setCustomShortcutCount(Object.keys(overrides).length);
  };

  useEffect(() => {
    const unsubTab = gaw.eventBus?.on('preferences_select_tab', (tabName) => {
      if (tabName === 'app' || tabName === 'builder') setActiveTab(tabName);
    });
    const unsubTheme = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    const unsubPrefs = gaw.eventBus?.on('ide_editor_prefs_changed', (prefs) => {
      if (!prefs || typeof prefs !== 'object') return;
      if (typeof prefs.fontSize === 'number') setEditorFontSize(prefs.fontSize);
      if (typeof prefs.tabSize === 'number') setEditorTabSize(prefs.tabSize);
      if (typeof prefs.formatOnSave === 'boolean') setFormatOnSave(prefs.formatOnSave);
      if (typeof prefs.showMinimap === 'boolean') setShowMinimap(prefs.showMinimap);
      if (typeof prefs.defaultCodeView === 'boolean') setDefaultCodeView(prefs.defaultCodeView);
    });
    const unsubLayout = gaw.eventBus?.on('ide_layout_prefs_changed', (layout) => {
      if (layout && typeof layout.ideSidebarWidth === 'number') {
        setIdeSidebarWidth(Math.round(layout.ideSidebarWidth));
      }
    });
    const unsubShortcuts = gaw.eventBus?.on('ide_shortcuts_changed', (next) => {
      const obj = next && typeof next === 'object' ? next : gaw.shortcuts?.getCustomOverrides?.() || {};
      setCustomShortcutCount(Object.keys(obj).length);
    });
    const unsubBuilder = gaw.eventBus?.on('builder_prefs_changed', () => {
      refreshBuilderPrefsFromStorage();
    });
    const unsubAppLayout = gaw.eventBus?.on('app_layout_dims_changed', (dims) => {
      if (dims && typeof dims === 'object') setAppLayoutDims(dims);
    });
    const unsubSidebar = gaw.eventBus?.on('sidebar_changed', (open) => {
      if (typeof open === 'boolean') setSidebarOpen(open);
    });

    return () => {
      if (unsubTab) unsubTab();
      if (unsubTheme) unsubTheme();
      if (unsubPrefs) unsubPrefs();
      if (unsubLayout) unsubLayout();
      if (unsubShortcuts) unsubShortcuts();
      if (unsubBuilder) unsubBuilder();
      if (unsubAppLayout) unsubAppLayout();
      if (unsubSidebar) unsubSidebar();
      if (savedAppTimerRef.current) clearTimeout(savedAppTimerRef.current);
    };
  }, [gaw.eventBus, gaw.shortcuts]);

  const isDark = currentTheme === 'vs-dark';

  const resolveSettingsTable = () => {
    try {
      const tables = gaw.db?.getTables ? gaw.db.getTables() : [];
      if (tables.includes('t_gaw_ext_settings')) return 't_gaw_ext_settings';
      if (tables.includes('t_gaw_settings')) return 't_gaw_settings';
    } catch {
      // fallback below
    }
    return 't_gaw_ext_settings';
  };
  const activeSettingsTable = resolveSettingsTable();

  const loadAppSettings = () => {
    try {
      if (gaw.workspace?.getSetting) {
        setAppName(gaw.workspace.getSetting('app_name', 'New App') || 'New App');
        setAppDescription(
          gaw.workspace.getSetting('app_description', '') ||
            gaw.workspace.getSetting('app_descripton', '') ||
            ''
        );
        setInitialPlugin(gaw.workspace.getSetting('initial_plugin', 'main') || 'main');
      } else {
        const tbl = resolveSettingsTable();
        const res = gaw.db?.queryObjects('SELECT key, value FROM ' + tbl + ';');
        if (Array.isArray(res)) {
          const map = {};
          res.forEach((row) => {
            map[row.key] = row.value;
          });
          setAppName(map['app_name'] || 'New App');
          setAppDescription(map['app_description'] || map['app_descripton'] || '');
          setInitialPlugin(map['initial_plugin'] || 'main');
        }
      }
      if (gaw.preferences?.getAppLayoutDimensions) {
        setAppLayoutDims(gaw.preferences.getAppLayoutDimensions());
      }
    } catch (e) {
      console.error('Failed to load settings in plugin:', e);
    }
  };

  useEffect(() => {
    loadAppSettings();
    const unsub = gaw.eventBus?.on('db_changed', loadAppSettings);
    return () => {
      if (unsub) unsub();
    };
  }, []);

  // --- App Preferences Handlers ---
  const handleSaveAppSettings = (e) => {
    if (e) e.preventDefault();
    try {
      const nameVal = appName.trim() || 'New App';
      const descVal = appDescription.trim();
      const initVal = initialPlugin.trim() || 'main';

      if (gaw.workspace?.setSetting) {
        gaw.workspace.setSetting('app_name', nameVal);
        gaw.workspace.setSetting('app_description', descVal);
        gaw.workspace.setSetting('initial_plugin', initVal);
      } else {
        const now = new Date().toISOString();
        const tbl = resolveSettingsTable();
        gaw.db.run("INSERT OR REPLACE INTO " + tbl + " (key, value, updated_at) VALUES ('app_name', ?, ?);", [nameVal, now]);
        gaw.db.run("INSERT OR REPLACE INTO " + tbl + " (key, value, updated_at) VALUES ('app_description', ?, ?);", [descVal, now]);
        gaw.db.run("INSERT OR REPLACE INTO " + tbl + " (key, value, updated_at) VALUES ('initial_plugin', ?, ?);", [initVal, now]);
        gaw.eventBus?.emit('db_changed');
      }

      setSavedAppSuccess(true);
      gaw.toast?.success('Updated app preferences in SQLite.');
      if (savedAppTimerRef.current) clearTimeout(savedAppTimerRef.current);
      savedAppTimerRef.current = setTimeout(() => {
        setSavedAppSuccess(false);
        savedAppTimerRef.current = null;
      }, 2500);
    } catch (err) {
      gaw.toast?.error('Failed to save app preferences: ' + err.message);
    }
  };

  const handleSaveAppLayoutDims = () => {
    const clean = {
      topHeight: Math.max(40, Math.min(400, Number(appLayoutDims.topHeight) || 96)),
      bottomHeight: Math.max(20, Math.min(300, Number(appLayoutDims.bottomHeight) || 28)),
      leftWidth: Math.max(160, Math.min(600, Number(appLayoutDims.leftWidth) || 280)),
      rightWidth: Math.max(160, Math.min(600, Number(appLayoutDims.rightWidth) || 300)),
    };
    setAppLayoutDims(clean);
    gaw.preferences?.setAppLayoutDimensions?.(clean);
    gaw.toast?.success('Updated App Mode layout dimensions.');
  };

  const handleResetAppLayoutDims = () => {
    const defaults = { topHeight: 96, bottomHeight: 28, leftWidth: 280, rightWidth: 300 };
    setAppLayoutDims(defaults);
    gaw.preferences?.setAppLayoutDimensions?.(defaults);
    gaw.toast?.info('Restored default App Mode layout dimensions.');
  };

  // --- Builder Preferences Handlers ---
  const handleThemeChange = (newTheme) => {
    try {
      setCurrentTheme(newTheme);
      safeSetStorage('gaw_theme', newTheme);
      if (gaw.navigation?.toggleTheme) {
        gaw.navigation.toggleTheme(newTheme);
      } else {
        gaw.eventBus?.emit('theme_changed', newTheme);
      }
      gaw.toast?.info('Theme switched to ' + (newTheme === 'vs-dark' ? 'Dark Mode' : 'Light Mode'));
    } catch (err) {
      gaw.toast?.error('Failed to change theme: ' + err.message);
    }
  };

  const updateEditorPref = (patch) => {
    const nextFontSize = patch.fontSize !== undefined ? patch.fontSize : editorFontSize;
    const nextTabSize = patch.tabSize !== undefined ? patch.tabSize : editorTabSize;
    const nextFormatOnSave = patch.formatOnSave !== undefined ? patch.formatOnSave : formatOnSave;
    const nextShowMinimap = patch.showMinimap !== undefined ? patch.showMinimap : showMinimap;
    const nextDefaultCodeView = patch.defaultCodeView !== undefined ? patch.defaultCodeView : defaultCodeView;

    setEditorFontSize(nextFontSize);
    setEditorTabSize(nextTabSize);
    setFormatOnSave(nextFormatOnSave);
    setShowMinimap(nextShowMinimap);
    setDefaultCodeView(nextDefaultCodeView);

    safeSetStorage('gaw_editor_font_size', String(nextFontSize));
    safeSetStorage('gaw_editor_tab_size', String(nextTabSize));
    safeSetStorage('gaw_format_on_save', String(nextFormatOnSave));
    safeSetStorage('gaw_editor_minimap', String(nextShowMinimap));
    safeSetStorage('gaw_default_code_view', String(nextDefaultCodeView));

    gaw.eventBus?.emit('ide_editor_prefs_changed', {
      fontSize: nextFontSize,
      tabSize: nextTabSize,
      formatOnSave: nextFormatOnSave,
      showMinimap: nextShowMinimap,
      defaultCodeView: nextDefaultCodeView,
    });
  };

  const handleIdeSidebarWidthChange = (nextVal) => {
    const clamped = Math.max(180, Math.min(650, Math.round(Number(nextVal) || 260)));
    setIdeSidebarWidth(clamped);
    safeSetStorage('gaw_ide_sidebar_width', String(clamped));
    gaw.eventBus?.emit('ide_layout_prefs_changed', { ideSidebarWidth: clamped });
  };

  const handleToggleDebugging = (enabled) => {
    setIsDebugEnabled(enabled);
    safeSetStorage('gaw_debugging_enabled', String(enabled));
    if (typeof window !== 'undefined' && window.__GAW_SET_DEBUGGING_ENABLED__) {
      window.__GAW_SET_DEBUGGING_ENABLED__(enabled);
    }
    gaw.toast?.info?.(enabled ? 'Startup performance debugging enabled.' : 'Startup debugging disabled.');
  };

  const openShortcutsTab = (tabName) => {
    gaw.shortcutsPendingTab = tabName;
    gaw.eventBus?.emit('shortcuts_select_tab', tabName);
    if (gaw.navigation?.openPlugin) {
      gaw.navigation.openPlugin('plugin_shortcuts');
    }
  };

  // --- Export / Import / Reset Builder Preferences (.json) ---
  const handleExportBuilderPrefs = () => {
    if (!gaw.preferences?.downloadJson) {
      gaw.toast?.error('Preferences export API is unavailable.');
      return;
    }
    const fileName = gaw.preferences.downloadJson();
    gaw.toast?.success('Exported Builder Preferences to ' + fileName);
  };

  const handleTriggerImportFile = () => {
    setImportError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleImportFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setPendingImport(null);

    try {
      const text = await file.text();
      const parsed = gaw.preferences?.parseJson?.(text);
      if (!parsed || !parsed.ok) {
        setImportError(parsed?.error || 'Unable to read preferences file.');
        return;
      }
      const initialSelection = {};
      parsed.availableSections.forEach((sec) => {
        initialSelection[sec] = true;
      });
      setSelectedImportSections(initialSelection);
      setPendingImport({
        fileName: file.name,
        result: parsed,
      });
    } catch (err) {
      setImportError('Failed to read file: ' + (err?.message || String(err)));
    }
  };

  const handleApplySelectedImport = () => {
    if (!pendingImport || !gaw.preferences?.applySnapshot) return;
    const chosen = pendingImport.result.availableSections.filter((sec) => Boolean(selectedImportSections[sec]));
    if (chosen.length === 0) {
      gaw.toast?.warning('Select at least one section to import.');
      return;
    }
    gaw.preferences.applySnapshot(pendingImport.result.data, chosen);
    refreshBuilderPrefsFromStorage();
    setPendingImport(null);
    setImportError(null);
    gaw.toast?.success(
      'Imported ' + chosen.length + ' builder preference ' + (chosen.length === 1 ? 'section.' : 'sections.')
    );
  };

  const handleResetBuilderPrefs = async () => {
    const confirmed = await gaw.dialog.confirm(
      'Reset all personal Gawkyy Builder Preferences (theme, editor settings, sidebar width, custom shortcuts, and diagnostics) to factory defaults? Your SQLite app preferences will not be affected.'
    );
    if (!confirmed) return;
    gaw.preferences?.resetToDefaults?.();
    refreshBuilderPrefsFromStorage();
    setPendingImport(null);
    setImportError(null);
    gaw.toast?.info('Builder Preferences restored to defaults.');
  };

  const selectedImportCount = pendingImport
    ? pendingImport.result.availableSections.filter((sec) => Boolean(selectedImportSections[sec])).length
    : 0;

  return (
    <div
      className={
        'w-full h-full p-4 md:p-8 overflow-y-auto select-text font-sans text-xs ' +
        (isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900')
      }
    >
      <div className="max-w-3xl mx-auto space-y-6 pb-16">
        {/* Header Banner */}
        <div
          className={
            'p-5 rounded-2xl border shadow-xl flex flex-wrap items-center justify-between gap-4 ' +
            (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
          }
        >
          <div className="flex items-center gap-3">
            <div
              className={
                'w-12 h-12 rounded-xl border flex items-center justify-center ' +
                (isDark
                  ? 'bg-blue-950/80 border-blue-700/50 text-blue-400'
                  : 'bg-blue-50 border-blue-200 text-blue-600')
              }
            >
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h1 className={'text-lg font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                Preferences
              </h1>
              <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                App Preferences belong to the current SQLite app; Builder Preferences are your personal Gawkyy IDE settings across all apps.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/25">
            System Component
          </span>
        </div>

        {/* Two-Tab Switcher: App Preferences vs Builder Preferences */}
        <div
          className={
            'grid grid-cols-2 gap-2 p-1.5 rounded-2xl border ' +
            (isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-200/70 border-slate-300')
          }
        >
          <button
            type="button"
            onClick={() => setActiveTab('app')}
            className={
              'flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition cursor-pointer ' +
              (activeTab === 'app'
                ? 'bg-emerald-600 text-white shadow-md'
                : isDark
                ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                : 'text-slate-700 hover:bg-white/80 hover:text-slate-950')
            }
          >
            <AppWindow className="w-4 h-4" />
            <span>App Preferences</span>
            <span
              className={
                'text-[10px] font-mono px-1.5 py-0.5 rounded ' +
                (activeTab === 'app'
                  ? 'bg-emerald-800/60 text-emerald-100'
                  : isDark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-slate-300/80 text-slate-600')
              }
            >
              SQLite DB
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className={
              'flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition cursor-pointer ' +
              (activeTab === 'builder'
                ? 'bg-blue-600 text-white shadow-md'
                : isDark
                ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                : 'text-slate-700 hover:bg-white/80 hover:text-slate-950')
            }
          >
            <Wrench className="w-4 h-4" />
            <span>Builder Preferences</span>
            <span
              className={
                'text-[10px] font-mono px-1.5 py-0.5 rounded ' +
                (activeTab === 'builder'
                  ? 'bg-blue-800/60 text-blue-100'
                  : isDark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-slate-300/80 text-slate-600')
              }
            >
              Personal / JSON
            </span>
          </button>
        </div>

        {/* ================================================================ */}
        {/* TAB 1: APP PREFERENCES (Stored in SQLite t_gaw_settings)         */}
        {/* ================================================================ */}
        {activeTab === 'app' && (
          <div className="space-y-6">
            <div
              className={
                'p-4 rounded-xl border flex items-start gap-3 ' +
                (isDark
                  ? 'bg-emerald-950/25 border-emerald-800/40 text-emerald-200'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900')
              }
            >
              <Database className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                <strong>Saved per application:</strong> These values are stored inside your active SQLite database (<code className="font-mono">{activeSettingsTable}</code>). Changing them affects the app you are building and travels with the database file.
              </div>
            </div>

            {/* App Identity & Startup Card */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-5 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <AppWindow className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-sm font-bold text-emerald-500 tracking-wide">
                    Application Identity & Startup
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">table: {activeSettingsTable}</span>
              </div>

              <form onSubmit={handleSaveAppSettings} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    App Name (<code className="font-mono text-[11px] text-emerald-400">app_name</code>)
                  </label>
                  <input
                    type="text"
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="New App"
                    className={
                      'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-emerald-500 transition ' +
                      (isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900')
                    }
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    App Description (<code className="font-mono text-[11px] text-emerald-400">app_description</code>)
                  </label>
                  <textarea
                    value={appDescription}
                    onChange={(e) => setAppDescription(e.target.value)}
                    placeholder="Custom Application Description"
                    rows={2}
                    className={
                      'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-emerald-500 transition ' +
                      (isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900')
                    }
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Initial Plugin (<code className="font-mono text-[11px] text-emerald-400">initial_plugin</code>)
                  </label>
                  <input
                    type="text"
                    value={initialPlugin}
                    onChange={(e) => setInitialPlugin(e.target.value)}
                    placeholder="main"
                    className={
                      'w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:border-emerald-500 transition ' +
                      (isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900')
                    }
                  />
                  <p className={'text-[10px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                    Target component ID or name launched on startup in App Mode (default: main).
                  </p>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition shadow-md flex items-center gap-2 active:scale-95 cursor-pointer"
                  >
                    {savedAppSuccess ? <Check className="w-4 h-4" /> : null}
                    <span>{savedAppSuccess ? 'Saved to SQLite!' : 'Save App Preferences'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* App Mode 5-Region Layout & Side Pane Card */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <Layout className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-sm font-bold text-emerald-500 tracking-wide">
                    App Mode Layout & Navigation Pane
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">5-region app shell</span>
              </div>

              <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                Configure the region dimensions (in pixels) used by your application in App Mode. When a database file is open, these dimensions are persisted in <code className="font-mono">{activeSettingsTable}</code>.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: 'topHeight', label: 'Top Bar (px)', min: 40, max: 400 },
                  { key: 'bottomHeight', label: 'Footer Bar (px)', min: 20, max: 300 },
                  { key: 'leftWidth', label: 'Left Pane (px)', min: 160, max: 600 },
                  { key: 'rightWidth', label: 'Right Pane (px)', min: 160, max: 600 },
                ].map((field) => (
                  <div
                    key={field.key}
                    className={
                      'p-3 rounded-xl border ' +
                      (isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200')
                    }
                  >
                    <label className={'block text-[10px] font-semibold mb-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      {field.label}
                    </label>
                    <input
                      type="number"
                      min={field.min}
                      max={field.max}
                      value={appLayoutDims[field.key]}
                      onChange={(e) =>
                        setAppLayoutDims((prev) => ({
                          ...prev,
                          [field.key]: Number(e.target.value),
                        }))
                      }
                      className={
                        'w-full px-2 py-1 rounded-lg border font-mono text-xs focus:outline-none focus:border-emerald-500 ' +
                        (isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900')
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveAppLayoutDims}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition shadow cursor-pointer"
                >
                  Apply Layout Dimensions
                </button>
                <button
                  type="button"
                  onClick={handleResetAppLayoutDims}
                  className={
                    'px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ' +
                    (isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200')
                  }
                >
                  Reset Layout Defaults
                </button>
              </div>

              <div className={'pt-4 border-t flex flex-wrap items-center justify-between gap-3 ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
                <div className="flex items-center gap-2">
                  <PanelLeft className="w-4 h-4 text-emerald-500" />
                  <span className={'text-xs font-semibold ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                    App Mode Left Navigation Pane:
                  </span>
                  <span
                    className={
                      'px-2 py-0.5 rounded text-[11px] font-mono font-bold ' +
                      (sidebarOpen
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : isDark
                        ? 'bg-slate-800 text-slate-400 border border-slate-700'
                        : 'bg-slate-200 text-slate-600 border border-slate-300')
                    }
                  >
                    {sidebarOpen ? 'Visible' : 'Collapsed'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (gaw.workspace?.toggleSidebar) {
                      gaw.workspace.toggleSidebar();
                      setSidebarOpen(!sidebarOpen);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition shadow flex items-center gap-1.5 cursor-pointer"
                >
                  <PanelLeft className="w-3.5 h-3.5" />
                  <span>{sidebarOpen ? 'Collapse App Pane' : 'Expand App Pane'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: BUILDER PREFERENCES (Personal, localStorage + JSON I/O)   */}
        {/* ================================================================ */}
        {activeTab === 'builder' && (
          <div className="space-y-6">
            {/* Hidden file input for JSON import */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFileSelected}
              className="hidden"
            />

            {/* Backup & Portability Card (Export / Import JSON + Reset) */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-blue-800/50' : 'bg-white border-blue-200')
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-blue-500" />
                  <h2 className="text-sm font-bold text-blue-500 tracking-wide">
                    Backup, Export & Import Builder Preferences
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">format: .json (schema v1)</span>
              </div>

              <p className={isDark ? 'text-slate-300' : 'text-slate-600'}>
                Your personal Gawkyy IDE settings (theme, Monaco editor options, sidebar width, custom keyboard shortcuts, custom toolbars, and diagnostics) are saved in this browser and persist across all apps you build. Export a <code className="font-mono">.json</code> copy to back them up or restore them on another machine.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportBuilderPrefs}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Preferences (.json)</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerImportFile}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition active:scale-95 flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Preferences (.json)</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetBuilderPrefs}
                  className={
                    'px-3.5 py-2 rounded-xl border font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer ml-auto ' +
                    (isDark
                      ? 'bg-red-950/30 border-red-800/50 text-red-300 hover:bg-red-900/50'
                      : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100')
                  }
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Defaults</span>
                </button>
              </div>

              {/* Cloud drive roadmap note */}
              <div
                className={
                  'p-3 rounded-xl border flex items-center gap-2 text-[11px] ' +
                  (isDark
                    ? 'bg-slate-950/70 border-slate-800 text-slate-400'
                    : 'bg-slate-50 border-slate-200 text-slate-600')
                }
              >
                <Cloud className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
                <span>
                  Machine-specific session lists (such as Recent Files) are excluded from export. Clockie H2 cloud-drive save/load will plug into this exact JSON format in a future update.
                </span>
              </div>

              {/* Import validation error */}
              {importError && (
                <div
                  className={
                    'p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ' +
                    (isDark
                      ? 'bg-red-950/40 border-red-700/60 text-red-200'
                      : 'bg-red-50 border-red-300 text-red-800')
                  }
                >
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">{importError}</div>
                  <button
                    type="button"
                    onClick={() => setImportError(null)}
                    className="p-0.5 rounded hover:bg-red-500/20 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Selective Import Preview Panel */}
              {pendingImport && (
                <div
                  className={
                    'p-4 rounded-xl border space-y-3 ' +
                    (isDark
                      ? 'bg-slate-950 border-emerald-700/50'
                      : 'bg-emerald-50/60 border-emerald-300')
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className={'font-bold text-xs ' + (isDark ? 'text-emerald-300' : 'text-emerald-800')}>
                        Ready to import: {pendingImport.fileName}
                      </div>
                      <div className={'text-[10px] font-mono mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                        Schema v{pendingImport.result.data.schemaVersion}
                        {pendingImport.result.data.appVersion
                          ? ' • Gawkyy v' + pendingImport.result.data.appVersion
                          : ''}
                        {pendingImport.result.data.exportedAt
                          ? ' • Exported ' + new Date(pendingImport.result.data.exportedAt).toLocaleString()
                          : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          const all = {};
                          pendingImport.result.availableSections.forEach((s) => {
                            all[s] = true;
                          });
                          setSelectedImportSections(all);
                        }}
                        className="text-blue-500 hover:underline font-semibold cursor-pointer"
                      >
                        Select all
                      </button>
                      <span className="text-slate-500">•</span>
                      <button
                        type="button"
                        onClick={() => setSelectedImportSections({})}
                        className="text-slate-400 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {pendingImport.result.availableSections.map((sec) => (
                      <label
                        key={sec}
                        className={
                          'flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ' +
                          (isDark
                            ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                            : 'bg-white border-slate-200 hover:border-slate-300')
                        }
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedImportSections[sec])}
                          onChange={(e) =>
                            setSelectedImportSections((prev) => ({
                              ...prev,
                              [sec]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className={'font-semibold text-xs ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                            {SECTION_LABELS[sec] || sec}
                          </div>
                          <div className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                            {pendingImport.result.sectionSummaries[sec] || 'Included in file'}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPendingImport(null)}
                      className={
                        'px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ' +
                        (isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100')
                      }
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={selectedImportCount === 0}
                      onClick={handleApplySelectedImport}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs shadow transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Apply Selected ({selectedImportCount})</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Visual Appearance Theme */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <h2 className="text-sm font-bold text-blue-500 tracking-wide">
                  Visual Appearance (Theme)
                </h2>
                <span className="text-[10px] font-mono text-slate-400">key: gaw_theme</span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => handleThemeChange('vs-dark')}
                  className={
                    'p-4 rounded-xl border font-semibold text-xs transition flex flex-col items-center gap-2 cursor-pointer ' +
                    (currentTheme === 'vs-dark'
                      ? 'bg-blue-600 border-blue-500 text-white shadow-lg ring-2 ring-blue-400/50'
                      : isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200')
                  }
                >
                  <Moon className="w-5 h-5 text-sky-300" />
                  <span>Dark Mode (vs-dark)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange('vs-light')}
                  className={
                    'p-4 rounded-xl border font-semibold text-xs transition flex flex-col items-center gap-2 cursor-pointer ' +
                    (currentTheme === 'vs-light'
                      ? 'bg-blue-600 border-blue-500 text-white shadow-lg ring-2 ring-blue-400/50'
                      : isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200')
                  }
                >
                  <Sun className="w-5 h-5 text-sky-400" />
                  <span>Light Mode (vs-light)</span>
                </button>
              </div>
            </div>

            {/* Monaco IDE Editor Preferences */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-blue-500" />
                  <h2 className="text-sm font-bold text-blue-500 tracking-wide">
                    Monaco IDE Editor Preferences
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">Applies immediately</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div
                  className={
                    'p-3.5 rounded-xl border flex items-center justify-between gap-3 ' +
                    (isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200')
                  }
                >
                  <div>
                    <div className={'font-semibold text-xs ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                      Editor Font Size
                    </div>
                    <div className={'text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Code font size in pixels
                    </div>
                  </div>
                  <select
                    value={editorFontSize}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      updateEditorPref({ fontSize: next });
                      gaw.toast?.info?.('Editor font size set to ' + next + 'px.');
                    }}
                    className={
                      'rounded-lg px-2.5 py-1.5 text-xs font-mono border focus:outline-none focus:border-blue-500 cursor-pointer ' +
                      (isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900')
                    }
                  >
                    <option value={12}>12 px</option>
                    <option value={13}>13 px</option>
                    <option value={14}>14 px</option>
                    <option value={16}>16 px</option>
                  </select>
                </div>

                <div
                  className={
                    'p-3.5 rounded-xl border flex items-center justify-between gap-3 ' +
                    (isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200')
                  }
                >
                  <div>
                    <div className={'font-semibold text-xs ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                      Tab Size (Indentation)
                    </div>
                    <div className={'text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Spaces per indent level
                    </div>
                  </div>
                  <select
                    value={editorTabSize}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      updateEditorPref({ tabSize: next });
                      gaw.toast?.info?.('Editor tab size set to ' + next + ' spaces.');
                    }}
                    className={
                      'rounded-lg px-2.5 py-1.5 text-xs font-mono border focus:outline-none focus:border-blue-500 cursor-pointer ' +
                      (isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900')
                    }
                  >
                    <option value={2}>2 spaces</option>
                    <option value={4}>4 spaces</option>
                  </select>
                </div>

                <label
                  className={
                    'p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ' +
                    (isDark
                      ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                  }
                >
                  <div>
                    <div className={'font-semibold text-xs ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                      Format on Save (Prettier)
                    </div>
                    <div className={'text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Automatically format when saving tabs
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formatOnSave}
                    onChange={(e) => updateEditorPref({ formatOnSave: e.target.checked })}
                    className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                  />
                </label>

                <label
                  className={
                    'p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ' +
                    (isDark
                      ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                  }
                >
                  <div>
                    <div className={'font-semibold text-xs ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                      Editor Minimap
                    </div>
                    <div className={'text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Show code overview bar in Monaco (Alt+V M)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showMinimap}
                    onChange={(e) => updateEditorPref({ showMinimap: e.target.checked })}
                    className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                  />
                </label>

                <label
                  className={
                    'sm:col-span-2 p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ' +
                    (isDark
                      ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                  }
                >
                  <div>
                    <div className={'font-semibold text-xs ' + (isDark ? 'text-slate-200' : 'text-slate-900')}>
                      Default Code View (Explorer)
                    </div>
                    <div className={'text-[10px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      When on, newly opened Explorer items start in Code / SQL / JSON view; when off, they open in Live UI / Data / Results / Report view (View → Toggle Default Code View)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={defaultCodeView}
                    onChange={(e) => updateEditorPref({ defaultCodeView: e.target.checked })}
                    className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* IDE Layout & Sidebar */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <PanelLeft className="w-4 h-4 text-sky-500" />
                  <h2 className="text-sm font-bold text-sky-500 tracking-wide">
                    IDE Layout & Explorer Side Bar
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">IDE Side Bar: Ctrl+B</span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={'font-semibold ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                      IDE Side Bar Width
                    </span>
                    <span className="font-mono font-bold text-sky-500">{ideSidebarWidth} px</span>
                  </div>
                  <input
                    type="range"
                    min={180}
                    max={650}
                    step={10}
                    value={ideSidebarWidth}
                    onChange={(e) => handleIdeSidebarWidthChange(e.target.value)}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                  <div className={'flex justify-between text-[10px] font-mono ' + (isDark ? 'text-slate-500' : 'text-slate-400')}>
                    <span>180 px</span>
                    <span>Default: 260 px</span>
                    <span>650 px</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => gaw.eventBus?.emit('ide_toggle_sidebar')}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs transition shadow flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                >
                  <PanelLeft className="w-3.5 h-3.5" />
                  <span>Toggle IDE Side Bar</span>
                </button>
              </div>
            </div>

            {/* Keyboard Shortcuts & Toolbars Links */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <Keyboard className="w-4 h-4 text-blue-500" />
                  <h2 className="text-sm font-bold text-blue-500 tracking-wide">
                    Keyboard Shortcuts & Custom Toolbars
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {customShortcutCount} custom {customShortcutCount === 1 ? 'shortcut' : 'shortcuts'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className={'text-xs flex-1 min-w-[220px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                  Customize IDE keyboard shortcuts, two-step chords, and multi-row toolbars (including Lucide icons and colours). All custom settings are automatically included in your Builder Preferences JSON backup.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => gaw.navigation?.openPlugin?.('plugin_toolbars')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Manage Toolbars</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openShortcutsTab('system')}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[11px] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>System shortcuts</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openShortcutsTab('custom')}
                    className={
                      'px-3 py-1.5 rounded-lg border font-semibold text-[11px] flex items-center gap-1.5 transition cursor-pointer ' +
                      (isDark
                        ? 'bg-slate-950 border-blue-500/40 text-blue-300 hover:bg-blue-950/40'
                        : 'bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100')
                    }
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Custom shortcuts</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Startup Performance Debugging */}
            <div
              className={
                'p-6 rounded-2xl border shadow-xl space-y-4 ' +
                (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
              }
            >
              <div className="flex items-center justify-between border-b pb-3 border-slate-800/30">
                <div className="flex items-center gap-2">
                  <Bug className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-sm font-bold text-emerald-500">
                    Startup Performance Debugging
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">key: gaw_debugging_enabled</span>
              </div>

              <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                Measure and log the execution duration of each startup milestone (SQLite WebAssembly load, schema creation, plugin compilation).
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <span className={'text-xs font-semibold ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                    Startup Diagnostics Logging:
                  </span>
                  <span
                    className={
                      'px-2 py-0.5 rounded text-xs font-mono font-bold ' +
                      (isDebugEnabled
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : isDark
                        ? 'bg-slate-800 text-slate-400 border border-slate-700'
                        : 'bg-slate-200 text-slate-600 border border-slate-300')
                    }
                  >
                    {isDebugEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleDebugging(!isDebugEnabled)}
                  className={
                    'px-4 py-2 rounded-xl text-xs font-semibold transition shadow-md flex items-center gap-2 cursor-pointer active:scale-95 ' +
                    (isDebugEnabled
                      ? 'bg-red-600 hover:bg-red-500 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white')
                  }
                >
                  <Bug className="w-4 h-4" />
                  <span>{isDebugEnabled ? 'Disable Startup Debugging' : 'Enable Startup Debugging'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
`;

export const DEFAULT_SHORTCUTS_PLUGIN_CODE = `/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useMemo, useRef): https://react.dev/reference/react
 * - KeyboardEvent API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 */
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Keyboard,
  Search,
  RotateCcw,
  AlertTriangle,
  Check,
  Sliders,
  Trash2,
} from 'lucide-react';

const CATEGORY_ORDER = ['File', 'Edit', 'Bridge', 'View', 'Go', 'Help', 'IDE'];

export default function ShortcutsPlugin({ gaw }) {
  const shortcutsApi = gaw.shortcuts;

  const [activeTab, setActiveTab] = useState(() => {
    const pending = gaw.shortcutsPendingTab;
    return pending === 'custom' ? 'custom' : 'system';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  const [overrides, setOverrides] = useState(() =>
    shortcutsApi ? shortcutsApi.getCustomOverrides() : {}
  );

  // Interactive key and two-step chord recorder state for Custom shortcuts
  const [recordingActionId, setRecordingActionId] = useState(null);
  const [recordedSteps, setRecordedSteps] = useState([]);
  const chordFinalizeTimerRef = useRef(null);

  useEffect(() => {
    if (gaw.shortcutsPendingTab === 'system' || gaw.shortcutsPendingTab === 'custom') {
      setActiveTab(gaw.shortcutsPendingTab);
    }
  }, [gaw.shortcutsPendingTab]);

  useEffect(() => {
    const unsubTheme = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    const unsubTab = gaw.eventBus?.on('shortcuts_select_tab', (tabName) => {
      if (tabName === 'system' || tabName === 'custom') {
        setActiveTab(tabName);
      }
    });
    const unsubChanged = gaw.eventBus?.on('ide_shortcuts_changed', (next) => {
      if (next && typeof next === 'object') {
        setOverrides(next);
      } else if (shortcutsApi) {
        setOverrides(shortcutsApi.getCustomOverrides());
      }
    });
    return () => {
      if (unsubTheme) unsubTheme();
      if (unsubTab) unsubTab();
      if (unsubChanged) unsubChanged();
    };
  }, [gaw.eventBus, shortcutsApi]);

  const isDark = currentTheme === 'vs-dark';

  // Pause global IDE shortcut dispatching while recording a custom shortcut
  useEffect(() => {
    shortcutsApi?.setRecording?.(recordingActionId !== null);
    return () => shortcutsApi?.setRecording?.(false);
  }, [recordingActionId, shortcutsApi]);

  const stopRecording = () => {
    if (chordFinalizeTimerRef.current) {
      clearTimeout(chordFinalizeTimerRef.current);
      chordFinalizeTimerRef.current = null;
    }
    setRecordingActionId(null);
    setRecordedSteps([]);
  };

  const applyOverrides = (next) => {
    setOverrides(next);
    shortcutsApi?.saveCustomOverrides?.(next);
  };

  // Capture physical keys while recording a single shortcut or a two-step chord
  useEffect(() => {
    if (!recordingActionId || !shortcutsApi) return;

    const handleCapture = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }

      if (e.key === 'Escape') {
        stopRecording();
        return;
      }

      // Pressing Enter while step 1 is captured saves the single-step shortcut immediately
      if (
        e.key === 'Enter' &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.shiftKey &&
        !e.metaKey &&
        recordedSteps.length === 1
      ) {
        const binding = shortcutsApi.normalizeBinding(recordedSteps[0]);
        if (binding) {
          applyOverrides({ ...overrides, [recordingActionId]: [binding] });
        }
        stopRecording();
        return;
      }

      const step = shortcutsApi.keyboardEventToStepString(e);
      if (!step) return;

      if (recordedSteps.length === 0) {
        // Require a modifier (Ctrl, Alt, or F1-F12) on step 1 so plain typing is not hijacked
        const hasModifier =
          step.includes('Ctrl+') || step.includes('Alt+') || /^F([1-9]|1[0-2])$/.test(step);
        if (!hasModifier) return;

        setRecordedSteps([step]);

        // Allow 1.5s for an optional second chord key; otherwise finalize as a 1-step binding
        if (chordFinalizeTimerRef.current) clearTimeout(chordFinalizeTimerRef.current);
        chordFinalizeTimerRef.current = setTimeout(() => {
          const singleBinding = shortcutsApi.normalizeBinding(step);
          if (singleBinding) {
            applyOverrides({ ...overrides, [recordingActionId]: [singleBinding] });
          }
          stopRecording();
        }, 1500);
      } else {
        // Second step received -> save immediately as a two-step chord (e.g. "Alt+N C")
        if (chordFinalizeTimerRef.current) {
          clearTimeout(chordFinalizeTimerRef.current);
          chordFinalizeTimerRef.current = null;
        }
        const chordBinding = shortcutsApi.normalizeBinding(recordedSteps[0] + ' ' + step);
        if (chordBinding) {
          applyOverrides({ ...overrides, [recordingActionId]: [chordBinding] });
        }
        stopRecording();
      }
    };

    window.addEventListener('keydown', handleCapture, true);
    return () => window.removeEventListener('keydown', handleCapture, true);
  }, [recordingActionId, recordedSteps, overrides, shortcutsApi]);

  useEffect(() => {
    return () => {
      if (chordFinalizeTimerRef.current) clearTimeout(chordFinalizeTimerRef.current);
    };
  }, []);

  const systemShortcuts = useMemo(
    () => (shortcutsApi ? shortcutsApi.getSystemShortcuts() : []),
    [shortcutsApi]
  );

  const conflicts = useMemo(
    () => (shortcutsApi ? shortcutsApi.detectConflicts(overrides) : []),
    [shortcutsApi, overrides]
  );

  const conflictingActionSet = useMemo(() => {
    const set = new Set();
    conflicts.forEach((c) => c.actionIds.forEach((id) => set.add(id)));
    return set;
  }, [conflicts]);

  const filteredShortcuts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return systemShortcuts.filter((def) => {
      if (activeTab === 'custom' && !def.customizable) return false;
      if (selectedCategory !== 'All' && def.category !== selectedCategory) return false;
      if (!q) return true;
      const effective = (shortcutsApi ? shortcutsApi.getEffectiveBindings(def.id, overrides) : def.defaultBindings)
        .join(' ')
        .toLowerCase();
      return (
        def.label.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q) ||
        def.category.toLowerCase().includes(q) ||
        effective.includes(q)
      );
    });
  }, [systemShortcuts, activeTab, searchQuery, selectedCategory, overrides, shortcutsApi]);

  const groupedShortcuts = useMemo(() => {
    const groups = new Map();
    for (const cat of CATEGORY_ORDER) {
      const items = filteredShortcuts.filter((s) => s.category === cat);
      if (items.length > 0) groups.set(cat, items);
    }
    return groups;
  }, [filteredShortcuts]);

  const customOverrideCount = Object.keys(overrides).length;

  const handleResetSingle = (id) => {
    const next = { ...overrides };
    delete next[id];
    applyOverrides(next);
  };

  const handleClearBinding = (id) => {
    applyOverrides({ ...overrides, [id]: [] });
  };

  const handleResetAll = () => {
    stopRecording();
    setOverrides({});
    shortcutsApi?.resetCustomOverrides?.();
  };

  if (!shortcutsApi) {
    return (
      <div className={'w-full h-full p-6 flex items-center justify-center text-xs ' + (isDark ? 'bg-slate-950 text-slate-300' : 'bg-slate-50 text-slate-700')}>
        Keyboard Shortcuts API is unavailable in this environment.
      </div>
    );
  }

  return (
    <div
      className={'w-full h-full p-4 md:p-6 overflow-y-auto select-text font-sans text-xs ' + (
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      )}
    >
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header Card */}
        <div
          className={'p-5 rounded-2xl border shadow-lg flex flex-wrap items-center justify-between gap-4 ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          )}
        >
          <div className="flex items-center gap-3">
            <div
              className={'w-11 h-11 rounded-xl border flex items-center justify-center ' + (
                isDark ? 'bg-blue-950/80 border-blue-700/50 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600'
              )}
            >
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                IDE Keyboard Shortcuts
              </h1>
              <p className={'text-[11px] mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Standardized shortcuts and two-step chords for Gawkyy IDE Mode (App Mode keeps native Cut, Copy, Paste, and Ctrl+Shift+F only).
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/25">
            System Component
          </span>
        </div>

        {/* Main Container */}
        <div
          className={'rounded-2xl border shadow-xl overflow-hidden flex flex-col ' + (
            isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
          )}
        >
          {/* Mode Tabs & Filter Bar */}
          <div
            className={'px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ' + (
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            )}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopRecording();
                  setActiveTab('system');
                }}
                className={'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer border ' + (
                  activeTab === 'system'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                    : isDark
                    ? 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                )}
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span>System shortcuts</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopRecording();
                  setActiveTab('custom');
                }}
                className={'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer border ' + (
                  activeTab === 'custom'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                    : isDark
                    ? 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                )}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Custom shortcuts</span>
                {customOverrideCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-600 text-white font-bold">
                    {customOverrideCount}
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 flex-1 justify-end min-w-[220px]">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by command or key..."
                  className={'w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border focus:outline-none ' + (
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500 focus:border-blue-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600'
                  )}
                />
              </div>

              {activeTab === 'custom' && customOverrideCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-500/40 bg-red-600/15 hover:bg-red-600/25 text-red-400 flex items-center gap-1.5 transition cursor-pointer"
                  title="Reset all customized shortcuts to system defaults"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset all</span>
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Row */}
          <div
            className={'px-5 py-2 border-b flex items-center gap-1.5 overflow-x-auto text-[11px] ' + (
              isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50/70'
            )}
          >
            {['All', ...CATEGORY_ORDER].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={'px-2.5 py-1 rounded-md font-semibold transition cursor-pointer whitespace-nowrap ' + (
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white'
                    : isDark
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-700 hover:bg-slate-200'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Conflict Warning Banner */}
          {conflicts.length > 0 && (
            <div className={'px-5 py-2.5 border-b text-xs flex items-center gap-2 ' + (
              isDark ? 'bg-red-950/50 border-red-700/50 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
            )}>
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>
                Shortcut conflict detected on:{' '}
                <strong>{conflicts.map((c) => c.binding).join(', ')}</strong>. Reassign or reset one of the conflicting commands below.
              </span>
            </div>
          )}

          {/* Active Recording Helper Banner */}
          {recordingActionId && (
            <div className={'px-5 py-2.5 border-b text-xs flex items-center justify-between gap-3 ' + (
              isDark ? 'bg-blue-950/60 border-blue-500/50 text-blue-100' : 'bg-blue-50 border-blue-300 text-blue-900'
            )}>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                <span>
                  {recordedSteps.length === 0
                    ? 'Press your shortcut starting with Ctrl, Alt, or F1-F12 (Esc cancels)...'
                    : 'Captured "' + recordedSteps[0] + '" - press a second key within 1.5s for a chord, or press Enter to save as single key.'}
                </span>
              </div>
              <button
                type="button"
                onClick={stopRecording}
                className="px-2.5 py-0.5 rounded bg-blue-700 hover:bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Shortcut List */}
          <div className="px-5 py-4 space-y-5">
            {groupedShortcuts.size === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No shortcuts match your filter.
              </div>
            ) : (
              Array.from(groupedShortcuts.entries()).map(([category, items]) => (
                <div key={category} className="space-y-2">
                  <h4
                    className={'text-xs font-bold pb-1 border-b ' + (
                      isDark ? 'text-sky-300 border-slate-800' : 'text-blue-700 border-slate-200'
                    )}
                  >
                    {category}
                  </h4>

                  <div className="divide-y divide-slate-800/20">
                    {items.map((def) => {
                      const effective = shortcutsApi.getEffectiveBindings(def.id, overrides);
                      const isOverridden = overrides[def.id] !== undefined;
                      const isRecordingThis = recordingActionId === def.id;
                      const hasConflict = conflictingActionSet.has(def.id);

                      return (
                        <div
                          key={def.id}
                          className={'py-2.5 px-2.5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ' + (
                            isRecordingThis
                              ? isDark
                                ? 'bg-blue-950/50 ring-1 ring-blue-500'
                                : 'bg-blue-50 ring-1 ring-blue-500'
                              : hasConflict
                              ? isDark
                                ? 'bg-red-950/30'
                                : 'bg-red-50'
                              : isDark
                              ? 'hover:bg-slate-800/60'
                              : 'hover:bg-slate-50'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={'text-xs font-semibold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                                {def.label}
                              </span>
                              {isOverridden && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-600/20 text-emerald-500 border border-emerald-500/30">
                                  Customized
                                </span>
                              )}
                              {hasConflict && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-600/20 text-red-400 border border-red-500/30">
                                  Conflict
                                </span>
                              )}
                            </div>
                            <p className={'text-[11px] mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                              {def.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                            {isRecordingThis ? (
                              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-blue-600 text-white animate-pulse">
                                {recordedSteps.length > 0 ? recordedSteps[0] + ' ...' : 'Listening...'}
                              </span>
                            ) : effective.length > 0 ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {effective.map((b, idx) => (
                                  <kbd
                                    key={idx}
                                    className={'px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ' + (
                                      hasConflict
                                        ? isDark
                                          ? 'bg-red-950/60 border-red-500/60 text-red-200'
                                          : 'bg-red-100 border-red-400 text-red-800'
                                        : isDark
                                        ? 'bg-slate-950 border-slate-700 text-sky-300'
                                        : 'bg-slate-100 border-slate-300 text-blue-800'
                                    )}
                                  >
                                    {b}
                                  </kbd>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] italic text-slate-500">Unassigned</span>
                            )}

                            {activeTab === 'custom' && def.customizable && (
                              <div className="flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isRecordingThis) {
                                      stopRecording();
                                    } else {
                                      stopRecording();
                                      setRecordingActionId(def.id);
                                      setRecordedSteps([]);
                                    }
                                  }}
                                  className={'px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer ' + (
                                    isRecordingThis
                                      ? 'bg-slate-700 text-white hover:bg-slate-600'
                                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                                  )}
                                >
                                  {isRecordingThis ? 'Cancel' : 'Record'}
                                </button>

                                {effective.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleClearBinding(def.id)}
                                    className={'p-1 rounded transition cursor-pointer ' + (
                                      isDark
                                        ? 'text-slate-400 hover:text-red-400 hover:bg-slate-700'
                                        : 'text-slate-500 hover:text-red-600 hover:bg-slate-200'
                                    )}
                                    title="Clear shortcut"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {isOverridden && (
                                  <button
                                    type="button"
                                    onClick={() => handleResetSingle(def.id)}
                                    className={'p-1 rounded transition cursor-pointer ' + (
                                      isDark
                                        ? 'text-slate-400 hover:text-emerald-400 hover:bg-slate-700'
                                        : 'text-slate-500 hover:text-emerald-600 hover:bg-slate-200'
                                    )}
                                    title={'Reset to default (' + def.defaultBindings.join(' / ') + ')'}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Tip */}
          <div
            className={'px-5 py-3 border-t flex items-center gap-1.5 text-[11px] ' + (
              isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
            )}
          >
            <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
            <span>
              Two-step chords (e.g. <code className="font-mono">Alt+N C</code>): press and release the first combo, then press the second key within 1.5s.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_NEW_COMPONENT_PLUGIN_CODE = `/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useCallback, useRef): https://react.dev/reference/react
 * - FileReader API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/FileReader
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FilePlus,
  FileCode,
  Cloud,
  HardDrive,
  Folder,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowUp,
  RefreshCw,
  ChevronRight,
  Plug,
  ClipboardPaste,
} from 'lucide-react';

const PROVIDERS = [
  { id: 'pcloud', label: 'pCloud' },
  { id: 'gdrive', label: 'Google Drive' },
  { id: 'dropbox', label: 'Dropbox' },
  { id: 'local', label: 'Local Drive' },
];

function formatProviderName(prov) {
  const found = PROVIDERS.find((p) => p.id === prov);
  return found ? found.label : String(prov || 'Clockie H2');
}

function isFolderNode(node) {
  if (!node || typeof node !== 'object') return false;
  const types = [node.type, node.itemType, node.kind, node.entryType]
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim().toLowerCase());
  if (types.some((t) => t === 'folder' || t === 'directory' || t === 'dir')) return true;
  if (node.isFolder === true || node.isDirectory === true || node.isDir === true) return true;
  if (String(node.mimeType || '').trim().toLowerCase() === 'application/vnd.google-apps.folder') return true;
  const isExplicitFile = types.includes('file') || node.isFile === true;
  if (!isExplicitFile && ((node.folderId && !node.fileId) || Array.isArray(node.children))) return true;
  return false;
}

export default function NewComponentPlugin({ gaw }) {
  const [activeTab, setActiveTab] = useState('blank');

  // Theme synchronization (Light & Dark Mode)
  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  // Blank Component Form State
  const [blankName, setBlankName] = useState('');
  const [blankDescription, setBlankDescription] = useState('Custom dynamic TSX component');

  // Local File Import State
  const [localFileContent, setLocalFileContent] = useState('');
  const [localFileName, setLocalFileName] = useState('');
  const [localName, setLocalName] = useState('');
  const [localDescription, setLocalDescription] = useState('Imported local TSX component');
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef(null);

  // Paste Component State
  const [pasteName, setPasteName] = useState('');
  const [pasteCode, setPasteCode] = useState('');
  const pasteNameInputRef = useRef(null);

  // Move cursor to the start of the Component Name input whenever Paste Component is selected
  useEffect(() => {
    if (activeTab === 'paste') {
      const timer = setTimeout(() => {
        const el = pasteNameInputRef.current;
        if (el) {
          el.focus();
          try {
            el.setSelectionRange(0, 0);
          } catch (_err) {
            // Ignore if selection range is unsupported
          }
        }
      }, 10);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  // Clockie H2 Bridge State (supports nested folders via pathStack + baseFolderId)
  const [bridgeState, setBridgeState] = useState(() =>
    gaw.bridge ? gaw.bridge.getState() : { status: 'disconnected', drives: {} }
  );
  const [selectedProvider, setSelectedProvider] = useState('pcloud');
  const [currentPath, setCurrentPath] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState(undefined);
  const [pathStack, setPathStack] = useState([]);
  const [entries, setEntries] = useState([]);
  const [showAllFiles, setShowAllFiles] = useState(false);
  const [h2Loading, setH2Loading] = useState(false);
  const [h2Error, setH2Error] = useState('');
  const [importingPath, setImportingPath] = useState(null);
  // Sequence counter ensures out-of-order async H2 folder responses never overwrite a newer selection
  const h2LoadSeqRef = useRef(0);

  useEffect(() => {
    if (!gaw.bridge) return;
    const unsub = gaw.bridge.subscribe((st) => setBridgeState(st));
    return unsub;
  }, [gaw.bridge]);

  const isConnected = bridgeState?.status === 'connected';

  // Auto-select first connected drive once Clockie H2 connects
  useEffect(() => {
    if (!isConnected) return;
    const drives = bridgeState.drives || {};
    if (!drives[selectedProvider]?.connected) {
      const firstReady = PROVIDERS.find((p) => drives[p.id]?.connected);
      if (firstReady) {
        setSelectedProvider(firstReady.id);
        setCurrentPath('');
        setCurrentFolderId(undefined);
        setPathStack([]);
      }
    }
  }, [isConnected, bridgeState.drives, selectedProvider]);

  // Browse folder contents via Clockie H2 v1.6 (handles both 'folder' and 'directory' types)
  const loadH2Folder = useCallback(async (provider, basePath, baseFolderId) => {
    if (!isConnected || !gaw.bridge) return;
    const seq = ++h2LoadSeqRef.current;
    setH2Loading(true);
    setH2Error('');
    try {
      const res = await gaw.bridge.listFolder({
        provider,
        driveRoot: true,
        basePath: basePath || '',
        baseFolderId: baseFolderId || undefined,
        maxDepth: 1,
      });
      if (seq !== h2LoadSeqRef.current) return;

      const rawNodes = Array.isArray(res?.nodes)
        ? res.nodes
        : Array.isArray(res?.tree?.children)
        ? res.tree.children
        : Array.isArray(res?.children)
        ? res.children
        : Array.isArray(res?.entries)
        ? res.entries
        : [];

      const sorted = [...rawNodes].sort((a, b) => {
        const aDir = isFolderNode(a);
        const bDir = isFolderNode(b);
        if (aDir !== bDir) return aDir ? -1 : 1;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });

      setEntries(sorted);
    } catch (err) {
      if (seq !== h2LoadSeqRef.current) return;
      setEntries([]);
      setH2Error(err?.message || 'Failed to browse Clockie H2 folder.');
    } finally {
      if (seq === h2LoadSeqRef.current) setH2Loading(false);
    }
  }, [isConnected, gaw.bridge]);

  useEffect(() => {
    if (activeTab === 'h2' && isConnected && bridgeState.drives?.[selectedProvider]?.connected) {
      loadH2Folder(selectedProvider, currentPath, currentFolderId);
    }
  }, [activeTab, isConnected, bridgeState.drives, selectedProvider, currentPath, currentFolderId, loadH2Folder]);

  const handleSelectProvider = (provId) => {
    setSelectedProvider(provId);
    setCurrentPath('');
    setCurrentFolderId(undefined);
    setPathStack([]);
    setH2Error('');
  };

  const handleEnterFolder = (node) => {
    const nextPath = node.relativePath || (currentPath ? currentPath + '/' + node.name : node.name);
    setPathStack((prev) => [...prev, { path: currentPath, folderId: currentFolderId, label: node.name }]);
    setCurrentPath(nextPath);
    setCurrentFolderId(node.folderId || node.id || undefined);
  };

  const handleGoUp = () => {
    if (pathStack.length === 0) return;
    const prevItem = pathStack[pathStack.length - 1];
    setPathStack((prev) => prev.slice(0, -1));
    setCurrentPath(prevItem.path || '');
    setCurrentFolderId(prevItem.folderId);
  };

  const handleGoRoot = () => {
    setPathStack([]);
    setCurrentPath('');
    setCurrentFolderId(undefined);
  };

  // Persist a component into SQLite and open it directly in Monaco IDE (or App Mode view)
  const saveAndOpenComponent = (pluginRecord) => {
    gaw.plugins.importPlugin(pluginRecord);
    gaw.toast?.success?.('Component "' + pluginRecord.name + '" added to workspace.');
    if (gaw.mode === 'ide' && gaw.plugins?.openInIDE) {
      gaw.plugins.openInIDE(pluginRecord.id, pluginRecord.name);
    } else if (gaw.navigation?.openPlugin) {
      gaw.navigation.openPlugin(pluginRecord.id);
    }
  };

  // Tab 1: Create Blank Component
  const handleCreateBlank = (e) => {
    if (e) e.preventDefault();
    setFormError('');

    const existingNames = (gaw.plugins?.getAll?.() || []).map((p) => p.name);
    let finalName = blankName.trim();
    if (!finalName) {
      finalName = 'New Component';
      let counter = 1;
      while (existingNames.includes(finalName)) {
        counter += 1;
        finalName = 'New Component ' + counter;
      }
    }

    const safeFnName = (finalName.replace(/[^a-zA-Z0-9]/g, '') || 'CustomComponent').replace(/^[0-9]/, 'C$&');
    const cleanId = 'plugin_' + finalName.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Date.now();
    const now = new Date().toISOString();

    const starterCode = [
      '/**',
      ' * Official Documentation:',
      ' * - React Hooks (useState, useEffect): https://react.dev/reference/react',
      ' * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react',
      ' */',
      "import React, { useState, useEffect } from 'react';",
      "import { Sparkles, RefreshCw, Database } from 'lucide-react';",
      '',
      'export default function ' + safeFnName + '({ gaw }) {',
      '  const [tables, setTables] = useState([]);',
      '  const [currentTheme, setCurrentTheme] = useState(() => gaw.theme || "vs-dark");',
      '',
      '  useEffect(() => {',
      "    const unsub = gaw.eventBus?.on('theme_changed', (th) => {",
      "      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);",
      '    });',
      '    return () => { if (unsub) unsub(); };',
      '  }, [gaw.eventBus]);',
      '',
      "  const isDark = currentTheme === 'vs-dark';",
      '',
      '  const loadData = () => {',
      '    try {',
      '      setTables(gaw.db.getTables());',
      '    } catch (err) {',
      "      gaw.toast.error('Query failed: ' + err.message);",
      '    }',
      '  };',
      '',
      '  useEffect(() => {',
      '    loadData();',
      '  }, []);',
      '',
      '  return (',
      "    <div className={'w-full h-full p-6 overflow-y-auto select-text ' + (isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900')}>",
      '      <div className="max-w-4xl mx-auto space-y-5">',
      "        <div className={'flex items-center justify-between pb-4 border-b ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>",
      '          <div>',
      '            <h1 className="text-lg font-bold flex items-center gap-2">',
      '              <Sparkles className="w-5 h-5 text-blue-500" />',
      '              <span>{' + JSON.stringify(finalName) + '}</span>',
      '            </h1>',
      "            <p className={'text-xs mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>",
      '              {' + JSON.stringify(blankDescription.trim() || 'Dynamic TSX component running against embedded SQLite and Clockie H2.') + '}',
      '            </p>',
      '          </div>',
      '          <button',
      '            type="button"',
      '            onClick={loadData}',
      '            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow transition cursor-pointer"',
      '          >',
      '            <RefreshCw className="w-3.5 h-3.5" />',
      '            <span>Refresh</span>',
      '          </button>',
      '        </div>',
      '',
      "        <div className={'p-4 rounded-xl border text-xs space-y-2 ' + (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')}>",
      '          <div className="flex items-center gap-2 font-semibold">',
      '            <Database className="w-4 h-4 text-emerald-500" />',
      '            <span>Active Database Tables ({tables.length})</span>',
      '          </div>',
      "          <p className={'font-mono ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>",
      "            {tables.join(', ') || 'No tables found yet.'}",
      '          </p>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\\n');

    saveAndOpenComponent({
      id: cleanId,
      name: finalName,
      version: '1.0.0',
      enabled: 1,
      icon: 'Boxes',
      menu_category: 'Custom',
      route: '/' + finalName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: blankDescription.trim() || 'Custom dynamic TSX component',
      code: starterCode,
      target_area: 'middle',
      created_at: now,
      updated_at: now,
    });
  };

  // Tab 2: Import Component from Clockie H2 Drives
  const handleImportH2File = async (node) => {
    const relPath = node.relativePath || (currentPath ? currentPath + '/' + node.name : node.name);
    setImportingPath(relPath);
    setH2Error('');
    try {
      const res = await gaw.bridge.readFile({
        provider: node.provider || selectedProvider,
        driveRoot: true,
        relativePath: relPath,
        fileId: node.fileId || node.id,
        encoding: 'utf-8',
      });
      const code = res?.content || '';
      const cleanName = String(node.name || 'Imported Component')
        .replace(/\\.(tsx|ts|jsx|js)$/i, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\\b\\w/g, (c) => c.toUpperCase());

      const pluginId =
        'plugin_h2_' +
        String(node.name || 'component')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_') +
        '_' +
        Date.now();
      const now = new Date().toISOString();

      saveAndOpenComponent({
        id: pluginId,
        name: cleanName,
        version: '1.0.0',
        enabled: 1,
        icon: 'Cloud',
        menu_category: formatProviderName(node.provider || selectedProvider),
        route: '/' + cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description:
          'Imported via Clockie H2 (' +
          formatProviderName(node.provider || selectedProvider) +
          '): ' +
          relPath,
        code,
        target_area: 'middle',
        created_at: now,
        updated_at: now,
      });
    } catch (err) {
      setH2Error('Failed to import from Clockie H2: ' + (err?.message || String(err)));
    } finally {
      setImportingPath(null);
    }
  };

  // Tab 3: Local File Picker
  const handleLocalFileChange = (e) => {
    setFormError('');
    const file = e.target.files?.[0];
    if (!file) return;

    setLocalFileName(file.name);
    const derivedName = file.name
      .replace(/\\.(tsx|ts|jsx|js)$/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\\b\\w/g, (ch) => ch.toUpperCase());
    setLocalName(derivedName);

    const reader = new FileReader();
    reader.onload = (ev) => {
      setLocalFileContent(String(ev.target?.result || ''));
    };
    reader.onerror = () => {
      setFormError('Failed to read the selected local file.');
    };
    reader.readAsText(file);
  };

  const handleInstallLocal = (e) => {
    if (e) e.preventDefault();
    setFormError('');
    if (!localFileContent) {
      setFormError('Please select a .tsx, .ts, .jsx, or .js file first.');
      return;
    }
    const finalName = localName.trim();
    if (!finalName) {
      setFormError('Please enter a component name.');
      return;
    }

    const pluginId = 'plugin_' + finalName.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Date.now();
    const now = new Date().toISOString();

    saveAndOpenComponent({
      id: pluginId,
      name: finalName,
      version: '1.0.0',
      enabled: 1,
      icon: 'Boxes',
      menu_category: 'Custom',
      route: '/' + finalName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: localDescription.trim() || 'Imported local TSX component',
      code: localFileContent,
      target_area: 'middle',
      created_at: now,
      updated_at: now,
    });
  };

  // Tab 4: Paste Component Helpers
  const stripMarkdownCodeFences = (raw) => {
    const fence = String.fromCharCode(96, 96, 96);
    const text = String(raw || '');
    const trimmed = text.trim();
    if (trimmed.startsWith(fence) && trimmed.endsWith(fence)) {
      const firstNewline = trimmed.indexOf('\\n');
      const lastFence = trimmed.lastIndexOf(fence);
      if (firstNewline !== -1 && lastFence > firstNewline) {
        return trimmed.slice(firstNewline + 1, lastFence).replace(/\\r?\\n$/, '');
      }
    }
    return text;
  };

  const handlePasteFromClipboard = async () => {
    setFormError('');
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip) {
          setPasteCode(clip);
        } else {
          setFormError('Clipboard is empty.');
        }
      } else {
        setFormError('Clipboard read is not available here — click inside the code box and press Ctrl+V.');
      }
    } catch (_err) {
      setFormError('Browser blocked direct clipboard access — click inside the code box and press Ctrl+V.');
    }
  };

  const canCreatePasted = Boolean(pasteName.trim() && pasteCode.trim());
  const pasteLineCount = pasteCode ? pasteCode.split('\\n').length : 0;

  const handleCreatePasted = (e) => {
    if (e) e.preventDefault();
    setFormError('');
    const rawName = pasteName.trim();
    const cleanedCode = stripMarkdownCodeFences(pasteCode);
    if (!rawName || !cleanedCode.trim()) {
      setFormError('Please enter a component name and paste the component code.');
      return;
    }

    // Append .tsx if no file extension was provided in the name
    const finalFilename = /\\.[a-zA-Z0-9]+$/.test(rawName) ? rawName : rawName + '.tsx';
    const baseSlug =
      finalFilename
        .replace(/\\.(tsx|ts|jsx|js)$/i, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'pasted_component';
    const pluginId = 'plugin_' + baseSlug + '_' + Date.now();
    const now = new Date().toISOString();

    saveAndOpenComponent({
      id: pluginId,
      name: finalFilename,
      version: '1.0.0',
      enabled: 1,
      icon: 'Boxes',
      menu_category: 'Custom',
      route: '/' + baseSlug.replace(/_/g, '-'),
      description: 'Pasted TSX component',
      code: cleanedCode,
      target_area: 'middle',
      created_at: now,
      updated_at: now,
    });
  };

  const visibleEntries = entries.filter((node) => {
    if (isFolderNode(node)) return true;
    if (showAllFiles) return true;
    return /\\.(tsx|ts|jsx|js)$/i.test(String(node.name || ''));
  });

  const hiddenOtherFileCount = entries.length - visibleEntries.length;

  return (
    <div
      className={'w-full h-full p-4 md:p-8 overflow-y-auto select-text font-sans text-xs ' + (
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      )}
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header Card */}
        <div
          className={'p-5 rounded-2xl border shadow-lg flex flex-wrap items-center justify-between gap-4 ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          )}
        >
          <div className="flex items-center gap-3">
            <div
              className={'w-11 h-11 rounded-xl border flex items-center justify-center ' + (
                isDark ? 'bg-blue-950/80 border-blue-700/50 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600'
              )}
            >
              <FilePlus className="w-5 h-5" />
            </div>
            <div>
              <h1 className={'text-base font-bold ' + (isDark ? 'text-white' : 'text-slate-900')}>
                New Component
              </h1>
              <p className={'text-[11px] mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Create a new blank User TSX component in the IDE or import an existing component from Clockie H2 cloud drives or your computer.
              </p>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div
          className={'rounded-2xl border shadow-xl overflow-hidden ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          )}
        >
          {/* Mode Tabs */}
          <div
            className={'px-5 pt-4 pb-3 border-b flex flex-wrap items-center gap-2 ' + (
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50/70'
            )}
          >
            <button
              type="button"
              onClick={() => { setFormError(''); setActiveTab('blank'); }}
              className={'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ' + (
                activeTab === 'blank'
                  ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                  : isDark
                  ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              )}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>New Blank Component</span>
            </button>

            <button
              type="button"
              onClick={() => { setFormError(''); setActiveTab('h2'); }}
              className={'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ' + (
                activeTab === 'h2'
                  ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                  : isDark
                  ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              )}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Import from Clockie H2 Drives</span>
              <span className={'w-2 h-2 rounded-full ' + (isConnected ? 'bg-emerald-400' : 'bg-red-400')} />
            </button>

            <button
              type="button"
              onClick={() => { setFormError(''); setActiveTab('local'); }}
              className={'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ' + (
                activeTab === 'local'
                  ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                  : isDark
                  ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              )}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Import from Local File</span>
            </button>

            <button
              type="button"
              onClick={() => { setFormError(''); setActiveTab('paste'); }}
              className={'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ' + (
                activeTab === 'paste'
                  ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                  : isDark
                  ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              )}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste Component</span>
            </button>
          </div>

          <div className="p-5 space-y-4">
            {formError && (
              <div
                className={'p-3 rounded-xl border text-xs flex items-center gap-2 ' + (
                  isDark ? 'bg-red-950/40 border-red-700/50 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
                )}
              >
                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* TAB 1: NEW BLANK COMPONENT */}
            {activeTab === 'blank' && (
              <form onSubmit={handleCreateBlank} className="space-y-4">
                <div>
                  <label className={'block text-xs font-semibold mb-1 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                    Component Name
                  </label>
                  <input
                    type="text"
                    value={blankName}
                    onChange={(e) => setBlankName(e.target.value)}
                    placeholder="e.g. Customer Summary Dashboard (leave empty for auto-naming)"
                    className={'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-blue-500 transition ' + (
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                    )}
                  />
                </div>

                <div>
                  <label className={'block text-xs font-semibold mb-1 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                    Description
                  </label>
                  <input
                    type="text"
                    value={blankDescription}
                    onChange={(e) => setBlankDescription(e.target.value)}
                    placeholder="Brief description of what this component does..."
                    className={'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-blue-500 transition ' + (
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                    )}
                  />
                </div>

                <div className="pt-1 flex items-center justify-between flex-wrap gap-3">
                  <span className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                    Creates a starter TSX component stored in SQLite and opens it straight in the editor.
                  </span>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition flex items-center gap-2 cursor-pointer"
                  >
                    <FilePlus className="w-4 h-4" />
                    <span>Create Blank Component</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: IMPORT FROM CLOCKIE H2 DRIVES */}
            {activeTab === 'h2' && (
              <div className="space-y-4">
                {!isConnected ? (
                  <div
                    className={'text-center py-8 px-4 rounded-xl border border-dashed space-y-3 ' + (
                      isDark ? 'border-slate-700 bg-slate-950/60' : 'border-slate-300 bg-slate-50'
                    )}
                  >
                    <Cloud className="w-10 h-10 mx-auto text-blue-500/80" />
                    <p className={'font-bold text-sm ' + (isDark ? 'text-white' : 'text-slate-900')}>
                      Clockie H2 Bridge is not connected
                    </p>
                    <p className={'text-xs max-w-md mx-auto ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                      Connect the Clockie H2 extension to browse and import TSX components from pCloud, Google Drive, Dropbox, and Local Drive.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => gaw.bridge?.reconnect?.()}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Plug className="w-3.5 h-3.5" />
                        <span>Reconnect Bridge</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => gaw.navigation?.openPlugin?.('plugin_clockie_h2')}
                        className={'px-4 py-2 rounded-lg font-semibold text-xs border transition cursor-pointer ' + (
                          isDark
                            ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                            : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                        )}
                      >
                        Open Clockie H2 Drives
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Drive Switcher & Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {PROVIDERS.map((prov) => {
                          const driveReady = Boolean(bridgeState.drives?.[prov.id]?.connected);
                          const isSelected = selectedProvider === prov.id;
                          return (
                            <button
                              key={prov.id}
                              type="button"
                              disabled={!driveReady}
                              onClick={() => handleSelectProvider(prov.id)}
                              className={'px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ' + (
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-500 shadow-xs cursor-pointer'
                                  : driveReady
                                  ? isDark
                                    ? 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800 cursor-pointer'
                                    : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200 cursor-pointer'
                                  : isDark
                                  ? 'bg-slate-950/40 text-slate-600 border-slate-800 cursor-not-allowed'
                                  : 'bg-slate-100/50 text-slate-400 border-slate-200 cursor-not-allowed'
                              )}
                            >
                              {prov.id === 'local' ? <HardDrive className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
                              <span>{prov.label}</span>
                              <span className={'w-2 h-2 rounded-full ' + (driveReady ? 'bg-emerald-400' : 'bg-slate-500')} />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-3">
                        <label className={'flex items-center gap-1.5 text-[11px] cursor-pointer ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                          <input
                            type="checkbox"
                            checked={showAllFiles}
                            onChange={(e) => setShowAllFiles(e.target.checked)}
                            className="rounded accent-blue-600 cursor-pointer"
                          />
                          <span>Show all files</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => loadH2Folder(selectedProvider, currentPath, currentFolderId)}
                          disabled={h2Loading}
                          className={'flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-50 ' + (
                            isDark
                              ? 'bg-slate-950 border-slate-700 text-sky-300 hover:bg-slate-800'
                              : 'bg-white border-slate-300 text-blue-700 hover:bg-slate-100'
                          )}
                        >
                          <RefreshCw className={'w-3.5 h-3.5 ' + (h2Loading ? 'animate-spin' : '')} />
                          <span>Refresh</span>
                        </button>
                      </div>
                    </div>

                    {/* Path Bar */}
                    <div
                      className={'flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ' + (
                        isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      )}
                    >
                      <div className="flex items-center gap-1.5 font-mono min-w-0">
                        <button
                          type="button"
                          onClick={handleGoRoot}
                          className="font-semibold text-blue-500 hover:underline cursor-pointer"
                        >
                          {formatProviderName(selectedProvider)}
                        </button>
                        <ChevronRight className="w-3.5 h-3.5 opacity-50 flex-shrink-0" />
                        <span className="truncate">{currentPath ? '/' + currentPath : '/ (Drive Root)'}</span>
                      </div>

                      {pathStack.length > 0 && (
                        <button
                          type="button"
                          onClick={handleGoUp}
                          className={'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ' + (
                            isDark
                              ? 'bg-blue-600/20 hover:bg-blue-600/30 text-blue-300'
                              : 'bg-blue-100 hover:bg-blue-200 text-blue-800'
                          )}
                        >
                          <ArrowUp className="w-3 h-3" />
                          <span>Up One Level</span>
                        </button>
                      )}
                    </div>

                    {h2Error && (
                      <div
                        className={'p-3 rounded-xl border text-xs flex items-center gap-2 ' + (
                          isDark ? 'bg-red-950/40 border-red-700/50 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
                        )}
                      >
                        <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                        <span>{h2Error}</span>
                      </div>
                    )}

                    {/* Folder & Component File Listing */}
                    <div
                      className={'rounded-xl border overflow-hidden ' + (
                        isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'
                      )}
                    >
                      {h2Loading && visibleEntries.length === 0 ? (
                        <div className={'py-10 text-center text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                          Loading {formatProviderName(selectedProvider)}...
                        </div>
                      ) : visibleEntries.length === 0 ? (
                        <div className={'py-10 text-center text-xs space-y-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                          <p>No folders or .tsx/.ts/.jsx/.js component files found in this folder.</p>
                          {hiddenOtherFileCount > 0 && (
                            <p className="text-[11px] opacity-80">
                              ({hiddenOtherFileCount} other file{hiddenOtherFileCount === 1 ? '' : 's'} hidden — tick "Show all files" above to inspect.)
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className={'divide-y max-h-96 overflow-y-auto ' + (isDark ? 'divide-slate-800' : 'divide-slate-200')}>
                          {visibleEntries.map((item) => {
                            const dir = isFolderNode(item);
                            const relPath = item.relativePath || (currentPath ? currentPath + '/' + item.name : item.name);
                            const isComponentFile = /\\.(tsx|ts|jsx|js)$/i.test(String(item.name || ''));
                            const isImportingThis = importingPath === relPath;

                            return (
                              <div
                                key={item.fileId || item.folderId || item.id || relPath}
                                className={'flex items-center justify-between gap-3 px-3.5 py-2.5 transition ' + (
                                  isDark ? 'hover:bg-slate-900' : 'hover:bg-slate-50'
                                )}
                              >
                                {dir ? (
                                  <button
                                    type="button"
                                    onClick={() => handleEnterFolder(item)}
                                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                                  >
                                    <Folder className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                    <span className={'font-semibold truncate ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                                      {item.name}
                                    </span>
                                    <ChevronRight className="w-3.5 h-3.5 opacity-40 ml-auto flex-shrink-0" />
                                  </button>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <FileCode
                                        className={'w-4 h-4 flex-shrink-0 ' + (
                                          isComponentFile ? 'text-emerald-500' : 'text-slate-400'
                                        )}
                                      />
                                      <div className="min-w-0">
                                        <p className={'font-semibold truncate ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>
                                          {item.name}
                                        </p>
                                        <p className={'text-[10px] font-mono truncate ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                                          {(((item.sizeBytes ?? item.size ?? 0) / 1024)).toFixed(1)} KB • {relPath}
                                        </p>
                                      </div>
                                    </div>
                                    {isComponentFile && (
                                      <button
                                        type="button"
                                        onClick={() => handleImportH2File(item)}
                                        disabled={Boolean(importingPath)}
                                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs shadow transition cursor-pointer flex-shrink-0"
                                      >
                                        <span>{isImportingThis ? 'Importing...' : 'Import'}</span>
                                        <ArrowRight className="w-3 h-3" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: IMPORT FROM LOCAL FILE */}
            {activeTab === 'local' && (
              <form onSubmit={handleInstallLocal} className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition group ' + (
                    isDark
                      ? 'border-slate-700 hover:border-blue-500 bg-slate-950/60 hover:bg-slate-950'
                      : 'border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50/40'
                  )}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".tsx,.ts,.jsx,.js"
                    onChange={handleLocalFileChange}
                    className="hidden"
                  />
                  <Upload className="w-8 h-8 mx-auto text-blue-500/80 group-hover:text-blue-500 transition mb-2" />
                  <p className={'font-semibold text-sm ' + (isDark ? 'text-white' : 'text-slate-900')}>
                    {localFileName || 'Choose a .tsx, .ts, .jsx, or .js component file'}
                  </p>
                  <p className={'text-[11px] mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                    Select any React component source file directly from your computer.
                  </p>
                  {localFileContent && (
                    <div className="mt-2.5 text-emerald-500 text-xs font-mono flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Loaded {localFileContent.split('\\n').length} lines of code</span>
                    </div>
                  )}
                </div>

                {localFileContent && (
                  <div className="space-y-4">
                    <div>
                      <label className={'block text-xs font-semibold mb-1 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                        Component Display Name
                      </label>
                      <input
                        type="text"
                        value={localName}
                        onChange={(e) => setLocalName(e.target.value)}
                        placeholder="e.g. Orders Management Desk"
                        className={'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-blue-500 ' + (
                          isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        )}
                      />
                    </div>

                    <div>
                      <label className={'block text-xs font-semibold mb-1 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                        Description
                      </label>
                      <input
                        type="text"
                        value={localDescription}
                        onChange={(e) => setLocalDescription(e.target.value)}
                        placeholder="Brief summary..."
                        className={'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-blue-500 ' + (
                          isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        )}
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Import & Open Component</span>
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* TAB 4: PASTE COMPONENT */}
            {activeTab === 'paste' && (
              <form onSubmit={handleCreatePasted} className="space-y-4">
                <div>
                  <label className={'block text-xs font-semibold mb-1 ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                    Component Name
                  </label>
                  <input
                    ref={pasteNameInputRef}
                    type="text"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder="e.g. CustomerSummary (adds .tsx automatically if no extension is given)"
                    className={'w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-blue-500 transition ' + (
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                    )}
                  />
                  {pasteName.trim() && (
                    <p className={'text-[11px] font-mono mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                      Filename: {/\\.[a-zA-Z0-9]+$/.test(pasteName.trim()) ? pasteName.trim() : pasteName.trim() + '.tsx'}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <label className={'text-xs font-semibold ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                        Component Code
                      </label>
                      {pasteLineCount > 0 && (
                        <span className={'text-[11px] font-mono ' + (isDark ? 'text-emerald-400' : 'text-emerald-700')}>
                          ({pasteLineCount} {pasteLineCount === 1 ? 'line' : 'lines'})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handlePasteFromClipboard}
                      className={'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ' + (
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-sky-300 hover:bg-slate-800'
                          : 'bg-white border-slate-300 text-blue-700 hover:bg-slate-100'
                      )}
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span>Paste from Clipboard</span>
                    </button>
                  </div>
                  <textarea
                    value={pasteCode}
                    onChange={(e) => setPasteCode(e.target.value)}
                    spellCheck={false}
                    rows={14}
                    placeholder="Paste your React / TypeScript (.tsx) component source code here..."
                    className={'w-full px-3 py-2.5 rounded-xl border font-mono text-xs leading-relaxed focus:outline-none focus:border-blue-500 transition resize-y ' + (
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                    )}
                  />
                </div>

                <div className="pt-1 flex items-center justify-between flex-wrap gap-3">
                  <span className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                    Outer markdown code fences are stripped automatically if pasted from an AI response.
                  </span>
                  <button
                    type="submit"
                    disabled={!canCreatePasted}
                    className={'px-4 py-2 rounded-xl font-semibold text-xs transition flex items-center gap-2 ' + (
                      canCreatePasted
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow cursor-pointer'
                        : isDark
                        ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                        : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                    )}
                  >
                    <FilePlus className="w-4 h-4" />
                    <span>Create Component</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_DEBUGGING_PLUGIN_CODE = `import React, { useState, useEffect, useRef } from 'react';
import { Bug, Activity, Clock, Zap, Copy, Check, Trash2, Sliders } from 'lucide-react';

export default function DebuggingPlugin({ gaw }) {
  const [isDebugEnabled, setIsDebugEnabled] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const val = localStorage.getItem('gaw_debugging_enabled');
        if (val === null) return true;
        return val === 'true';
      } catch {
        return true;
      }
    }
    return true;
  });

  const [logs, setLogs] = useState([]);
  const [filterCategory, setFilterCategory] = useState('all');
  const [copied, setCopied] = useState(false);
  // Tracks the last rendered log signature so the poll skips state updates when no new logs arrived
  const lastLogSigRef = useRef('');
  const copyTimerRef = useRef(null);

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw.theme || 'vs-dark';
  });

  const isDark = currentTheme === 'vs-dark';

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const loadLogs = () => {
    if (typeof window !== 'undefined' && Array.isArray(window.__GAW_DEBUG_LOGS__)) {
      const current = window.__GAW_DEBUG_LOGS__;
      const last = current.length > 0 ? current[current.length - 1] : null;
      const sig = current.length + ':' + (last ? String(last.id ?? last.endTimeMs ?? last.stage ?? '') : '');
      if (sig !== lastLogSigRef.current) {
        lastLogSigRef.current = sig;
        setLogs([...current]);
      }
    }
  };

  useEffect(() => {
    loadLogs();
    const interval = setInterval(loadLogs, 500);
    return () => {
      clearInterval(interval);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleToggleDebug = (enabled) => {
    setIsDebugEnabled(enabled);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('gaw_debugging_enabled', String(enabled));
      } catch {
        // ignore storage errors
      }
      if (window.__GAW_SET_DEBUGGING_ENABLED__) {
        window.__GAW_SET_DEBUGGING_ENABLED__(enabled);
      }
    }
    gaw.toast?.info?.(enabled ? 'Startup performance debugging enabled.' : 'Startup debugging disabled.');
  };

  const handleClearLogs = () => {
    if (typeof window !== 'undefined') {
      if (window.__GAW_CLEAR_DEBUG_LOGS__) {
        window.__GAW_CLEAR_DEBUG_LOGS__();
      } else {
        window.__GAW_DEBUG_LOGS__ = [];
      }
    }
    lastLogSigRef.current = '0:';
    setLogs([]);
    gaw.toast?.success?.('Debug logs cleared.');
  };

  const handleCopyLogs = () => {
    const summaryText = logs.map(l => \`[\${l.durationSecFormatted}] \${l.stage} (\${l.durationMs}ms) - \${l.details || 'N/A'}\`).join('\\n');
    const payload = \`Gawkyy Startup Performance Diagnostics Log:\\n\${summaryText}\`;
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      gaw.toast?.error?.('Clipboard API is unavailable in this browser context.');
      return;
    }
    navigator.clipboard.writeText(payload)
      .then(() => {
        setCopied(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          setCopied(false);
          copyTimerRef.current = null;
        }, 2000);
        gaw.toast?.success?.('Performance log copied to clipboard!');
      })
      .catch(() => {
        gaw.toast?.error?.('Failed to copy performance log to clipboard.');
      });
  };

  const filteredLogs = logs.filter(l => filterCategory === 'all' || l.category === filterCategory);

  const totalDurationMs = logs.length > 0 ? Math.max(...logs.map(l => l.endTimeMs)) : 0;
  const totalDurationSec = (totalDurationMs / 1000).toFixed(1) + 's';
  const wasmLog = logs.find(l => l.stage.includes('WASM') || l.category === 'wasm');
  const wasmSec = wasmLog ? wasmLog.durationSecFormatted : 'N/A';

  return (
    <div className={'w-full h-full min-h-0 overflow-y-auto p-6 transition-colors font-sans select-text ' + (
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    )}>
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Header Title Banner */}
        <div className={'p-6 rounded-2xl border shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ' + (
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-red-500/20 text-red-400 border border-red-500/30">
              <Bug className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Startup Performance Debugging & Subsystem Timings</h1>
              <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                Real-time diagnostic timing measurements for each subsystem during application startup (measured to nearest 0.1s).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={'px-3 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1.5 ' + (
              isDebugEnabled
                ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/30'
                : (isDark ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-slate-200 text-slate-600 border border-slate-300')
            )}>
              <span className={'w-2 h-2 rounded-full ' + (isDebugEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500')} />
              {isDebugEnabled ? 'Debugging Active' : 'Debugging Inactive'}
            </span>
          </div>
        </div>

        {/* Debugging Setting Switcher Card */}
        <div className={'p-5 rounded-2xl border shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ' + (
          isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-red-500">
              <Sliders className="w-4 h-4" />
              <span>Startup Diagnostics Setting</span>
            </div>
            <p className={'text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
              Controls whether startup timing logs are collected. Setting is saved in browser local storage (<code className={'font-mono ' + (isDark ? 'text-red-300' : 'text-red-700')}>gaw_debugging_enabled</code>).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleToggleDebug(!isDebugEnabled)}
              className={'px-4 py-2 rounded-xl text-xs font-bold transition shadow-md flex items-center gap-2 cursor-pointer active:scale-95 ' + (
                isDebugEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : (isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700' : 'bg-slate-200 hover:bg-slate-300 text-slate-800 border border-slate-300')
              )}
            >
              <Bug className="w-4 h-4" />
              <span>{isDebugEnabled ? 'Startup Debugging: On' : 'Startup Debugging: Off'}</span>
            </button>
          </div>
        </div>

        {/* Highlights KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className={'p-4 rounded-2xl border shadow-md space-y-1 ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total App Startup Time</span>
              <Clock className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-extrabold text-blue-400 font-mono">
              {totalDurationSec}
            </div>
            <div className="text-[10px] text-slate-500">From DOM load to isEngineReady = true</div>
          </div>

          <div className={'p-4 rounded-2xl border shadow-md space-y-1 ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>SQLite WASM Load Time</span>
              <Zap className="w-4 h-4 text-red-400" />
            </div>
            <div className="text-2xl font-extrabold text-red-400 font-mono">
              {wasmSec}
            </div>
            <div className="text-[10px] text-slate-500">sql.js WebAssembly binary fetch & compile</div>
          </div>

          <div className={'p-4 rounded-2xl border shadow-md space-y-1 ' + (
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Logged Startup Milestones</span>
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-extrabold text-emerald-400 font-mono">
              {logs.length} stages
            </div>
            <div className="text-[10px] text-slate-500">Subsystem stages captured</div>
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {['all', 'wasm', 'database', 'app', 'plugins', 'storage', 'system'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={'px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition border-2 cursor-pointer active:scale-95 ' + (
                  filterCategory === cat
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                    : isDark
                    ? 'bg-slate-800/90 text-slate-200 border-slate-700 hover:bg-slate-700 hover:border-slate-600 hover:text-white'
                    : 'bg-slate-200/90 text-slate-800 border-slate-300 hover:bg-slate-300 hover:border-slate-400 hover:text-black'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Log Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLogs}
              className={'px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer active:scale-95 border ' + (
                isDark
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
              )}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
            </button>

            <button
              type="button"
              onClick={handleClearLogs}
              className={'px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer active:scale-95 border ' + (
                isDark
                  ? 'bg-slate-800 hover:bg-red-950/80 text-red-300 border-red-900/40'
                  : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
              )}
            >
              <Trash2 className="w-3.5 h-3.5 text-red-500" />
              <span>Clear Log</span>
            </button>
          </div>
        </div>

        {/* Detailed Timings Table */}
        <div className={'rounded-2xl border shadow-xl overflow-hidden ' + (
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className={'p-4 border-b flex items-center justify-between ' + (isDark ? 'border-slate-800' : 'border-slate-200')}>
            <h3 className={'text-xs font-bold tracking-wide ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
              Startup Stage Timing Logs (Nearest 0.1s)
            </h3>
            <span className="text-[10px] text-slate-500 font-mono">
              Timings measured relative to DOM load start
            </span>
          </div>

          {filteredLogs.length === 0 ? (
            <div className={'p-12 text-center space-y-2 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
              <Bug className={'w-8 h-8 mx-auto mb-2 ' + (isDark ? 'text-slate-600' : 'text-slate-400')} />
              <p className="text-xs font-semibold">No startup timing logs recorded yet.</p>
              <p className="text-[11px] text-slate-500">Ensure startup debugging is enabled and reload the app to record subsystem timing logs.</p>
            </div>
          ) : (
            <div className={'divide-y ' + (isDark ? 'divide-slate-800/60' : 'divide-slate-200')}>
              {filteredLogs.map((log, idx) => (
                <div key={log.id || idx} className={'p-4 transition space-y-2 ' + (isDark ? 'hover:bg-slate-800/30' : 'hover:bg-slate-50')}>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <span className={'px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider ' + (
                        log.category === 'wasm'
                          ? (isDark ? 'bg-red-500/20 text-red-300 border border-red-500/30' : 'bg-red-50 text-red-700 border border-red-200')
                          : log.category === 'database'
                          ? (isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border border-emerald-200')
                          : log.category === 'plugins' || log.category === 'app'
                          ? (isDark ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' : 'bg-blue-50 text-blue-700 border border-blue-200')
                          : (isDark ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-slate-100 text-slate-700 border border-slate-300')
                      )}>
                        {log.category}
                      </span>
                      <span className={'text-xs font-bold ' + (isDark ? 'text-slate-100' : 'text-slate-900')}>{log.stage}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className={'text-xs font-bold font-mono px-2 py-0.5 rounded border ' + (
                        isDark ? 'text-red-400 bg-red-500/10 border-red-500/20' : 'text-red-700 bg-red-50 border-red-200'
                      )}>
                        {log.durationSecFormatted}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        ({Math.round(log.durationMs)}ms)
                      </span>
                    </div>
                  </div>

                  {/* Relative timeline visual bar */}
                  <div className={'w-full h-2 rounded-full overflow-hidden p-0.5 border ' + (
                    isDark ? 'bg-slate-950 border-slate-800/80' : 'bg-slate-200 border-slate-300'
                  )}>
                    <div
                      className={'h-full rounded-full transition-all duration-500 ' + (
                        log.category === 'wasm' ? 'bg-red-500' :
                        log.category === 'database' ? 'bg-emerald-500' :
                        log.category === 'plugins' ? 'bg-blue-500' :
                        'bg-blue-500'
                      )}
                      style={{
                        width: \`\${Math.min(100, Math.max(2, (log.durationMs / (totalDurationMs || 1)) * 100))}\%\`
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{log.details || 'Subsystem execution complete'}</span>
                    <span className="font-mono">Start: +{(log.startTimeMs / 1000).toFixed(1)}s</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
`;

export const DEFAULT_AI_SPEC_GENERATOR_PLUGIN_CODE = `/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useMemo): https://react.dev/reference/react
 * - Clipboard API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText
 * - sql.js (SQLite WebAssembly): https://sql.js.org/
 * - TypeScript Declaration Files (.d.ts): https://www.typescriptlang.org/docs/handbook/declaration-files/introduction.html
 */
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Copy, Check, Database, Sparkles, FileCode, Package, Search, X } from 'lucide-react';

const FALLBACK_RUNTIME_INFO = {
  name: 'gawkyy-studio-app',
  version: '1.5.8',
  description:
    'Gawkyy Studio in-browser SQLite and React TSX runtime environment for dynamic components.',
  runtimeStack: [
    { name: 'react', version: '^19.0.1', role: 'UI component runtime and hooks' },
    { name: 'react-dom', version: '^19.0.1', role: 'Browser DOM renderer' },
    { name: 'lucide-react', version: '^0.546.0', role: 'Vector icon library' },
    { name: 'sql.js', version: '^1.14.2', role: 'In-browser SQLite WebAssembly engine' },
    { name: 'sucrase', version: '^3.35.1', role: 'In-browser TypeScript and TSX transpiler' },
    { name: 'prettier', version: '^3.9.9', role: 'In-browser code formatter' },
    { name: 'tailwindcss', version: '^4.3.3', role: 'Utility-first CSS styling' },
  ],
  packageJson: {
    name: 'gawkyy-studio-app',
    version: '1.5.8',
    private: true,
    type: 'module',
    dependencies: {
      react: '^19.0.1',
      'react-dom': '^19.0.1',
      'lucide-react': '^0.546.0',
      'sql.js': '^1.14.2',
      sucrase: '^3.35.1',
      prettier: '^3.9.9',
      tailwindcss: '^4.3.3',
    },
  },
};

const VALID_TABS = new Set(['prompt', 'types', 'runtime']);

export default function AISpecGeneratorPlugin({ gaw }) {
  // Support direct deep-linking from Command Palette into Prompt Builder, API Types, or Runtime Stack
  const [activeTab, setActiveTab] = useState<string>(() => {
    const pending = gaw?.aiSpecPendingTab;
    if (typeof pending === 'string' && VALID_TABS.has(pending)) {
      gaw.aiSpecPendingTab = undefined;
      return pending;
    }
    return 'prompt';
  });

  const [customGoal, setCustomGoal] = useState(
    'Build an interactive Order Processing and Invoice Dispatch dashboard with status filtering and total metrics calculation.'
  );
  const [includeSchema, setIncludeSchema] = useState(true);
  const [includeSystemTables, setIncludeSystemTables] = useState(false);
  const [includeLiveApiTypes, setIncludeLiveApiTypes] = useState(true);
  const [schemaVersion, setSchemaVersion] = useState(0);
  const [typesSearch, setTypesSearch] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);
  const copyTimerRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw?.theme || 'vs-dark';
  });

  // Listen for live theme toggles across the IDE and App modes
  useEffect(() => {
    const unsub = gaw?.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw?.eventBus]);

  // Listen for Command Palette tab-selection events when this component is already open
  useEffect(() => {
    const unsub = gaw?.eventBus?.on('ai_spec_select_tab', (tab) => {
      if (typeof tab === 'string' && VALID_TABS.has(tab)) {
        setActiveTab(tab);
        if (gaw) gaw.aiSpecPendingTab = undefined;
      }
    });
    return () => { if (unsub) unsub(); };
  }, [gaw]);

  // Refresh exported SQLite schema and sample rows automatically when tables or data change
  useEffect(() => {
    const unsub = gaw?.eventBus?.on('db_changed', () => {
      setSchemaVersion((v) => v + 1);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw?.eventBus]);

  const isDark = currentTheme === 'vs-dark';

  // Read semantic API contract version (gaw.d.ts) exposed by the host runtime
  const apiVersion = useMemo(() => {
    try {
      const v = gaw?.reference?.getApiVersion?.() || gaw?.apiVersion;
      if (typeof v === 'string' && v.trim()) return v.trim();
    } catch {
      // Fall back below if unavailable
    }
    return '1.0.2';
  }, [gaw?.reference, gaw?.apiVersion]);

  // Read live gaw.d.ts declarations directly from the host IDE runtime so docs never drift
  const liveGawTypes = useMemo(() => {
    try {
      const raw = gaw?.reference?.getGawTypesDeclaration?.();
      if (typeof raw === 'string' && raw.trim()) return raw.trim();
    } catch {
      // Fall back below if reference service is unavailable
    }
    return '// Live gaw.d.ts type declarations are unavailable in this host context.';
  }, [gaw?.reference]);

  // Read live runtime stack and package.json manifest from the host runtime
  const runtimeInfo = useMemo(() => {
    try {
      const info = gaw?.reference?.getRuntimePackageInfo?.();
      if (info && Array.isArray(info.runtimeStack)) return info;
    } catch {
      // Fall back to default manifest
    }
    return FALLBACK_RUNTIME_INFO;
  }, [gaw?.reference]);

  const formattedPackageJson = useMemo(() => {
    return JSON.stringify(runtimeInfo.packageJson || FALLBACK_RUNTIME_INFO.packageJson, null, 2);
  }, [runtimeInfo]);

  // Split gaw.d.ts into numbered lines and compute live search matches for Tab 2
  const gawTypesLines = useMemo(() => liveGawTypes.split('\\n'), [liveGawTypes]);

  const filteredGawTypesLines = useMemo(() => {
    const needle = typesSearch.trim().toLowerCase();
    return gawTypesLines
      .map((text, idx) => ({ lineNumber: idx + 1, text }))
      .filter((entry) => !needle || entry.text.toLowerCase().includes(needle));
  }, [gawTypesLines, typesSearch]);

  // Extract live database schema and up to 2 sample rows per table from SQLite
  const schemaDetails = useMemo(() => {
    if (!includeSchema || !gaw?.db?.getSchema) return [];
    try {
      const schemas = gaw.db.getSchema() || [];
      return schemas
        .filter((table) => {
          if (includeSystemTables) return true;
          const name = String(table.name || '');
          return !table.isSystem && !name.startsWith('t_gaw_') && !name.startsWith('sqlite_');
        })
        .map((table) => {
          const sampleRows: Record<string, any>[] = [];
          try {
            const safeTableName = String(table.name || '').replace(/"/g, '""');
            const res = gaw.db.query('SELECT * FROM "' + safeTableName + '" LIMIT 2;');
            if (res && Array.isArray(res.values) && Array.isArray(res.columns)) {
              res.values.forEach((row) => {
                const obj: Record<string, any> = {};
                res.columns.forEach((col, i) => {
                  obj[col] = row[i];
                });
                sampleRows.push(obj);
              });
            }
          } catch {
            // Skip sample rows if a view or table query fails
          }

          return {
            table: table.name,
            type: table.type,
            rowCount: table.rowCount,
            columns: (table.columns || []).map((c) => ({
              name: c.name,
              type: c.type,
              isPrimary: c.pk === 1,
            })),
            sampleRows,
          };
        });
    } catch {
      return [];
    }
  }, [gaw?.db, includeSchema, includeSystemTables, schemaVersion]);

  // Assemble the AI prompt with live runtime stack versions, optional full gaw.d.ts, and SQLite schema
  const generatedPrompt = useMemo(() => {
    const stackSummary = (runtimeInfo.runtimeStack || [])
      .map((pkg) => '- ' + pkg.name + ' (' + pkg.version + '): ' + pkg.role)
      .join('\\n');

    const lines = [
      'Write a dynamic runtime component for Gawkyy — a web-native database platform powered by in-browser SQLite (sql.js).',
      '',
      '### Objective',
      customGoal || 'Build a high-performance React component for Gawkyy.',
      '',
      '### Host Environment and Runtime Stack (Runtime v' + (runtimeInfo.version || '1.5.8') + ', API v' + apiVersion + ')',
      stackSummary,
      '- Components are compiled in-browser at runtime using Sucrase (no server restart required).',
      '- Standard React hooks (useState, useEffect, useMemo, useCallback, useRef) and Lucide icons (from lucide-react) are available.',
      '- The component must export a default React function accepting { gaw }:',
      '  export default function MyComponent({ gaw }: { gaw: GAWContext }) { ... }',
    ];

    if (includeLiveApiTypes) {
      lines.push(
        '',
        '### Live Gawkyy API TypeScript Definitions (gaw.d.ts — API v' + apiVersion + ')',
        '\`\`\`ts',
        liveGawTypes,
        '\`\`\`'
      );
    } else {
      lines.push(
        '',
        '### Core Gawkyy Context Summary (API v' + apiVersion + ')',
        '- gaw.apiVersion: semantic component API contract version string (e.g. "' + apiVersion + '")',
        '- gaw.db: query(sql, params), queryObjects<T>(sql, params), run(sql, params), exec(sql), getTables(), getSchema(), getTableData(tableName, limit)',
        '- gaw.toast: success(msg), error(msg), info(msg), warning(msg)',
        '- gaw.dialog: confirm(msg), alert(msg), prompt(msg, defaultValue)',
        '- gaw.bridge: getState(), subscribe(), pickFile(opts), pickSaveFile(opts), listFolder(opts), readFile(opts), readBinaryFile(opts), saveFile(opts), saveBinaryFile(opts), createFolder(opts)',
        '- gaw.navigation: navigate(route), openQuery(sql), openSpreadsheet(data, name), openReport(id), openPlugin(id), openIDE(tab), openAI(), openSettings()',
        '- gaw.eventBus: on(event, cb), emit(event, ...args) — e.g. db_changed and theme_changed',
        '- gaw.storage, gaw.plugins, gaw.workspace, gaw.preferences, gaw.ideActions, gaw.reference, gaw.theme'
      );
    }

    if (includeSchema) {
      lines.push(
        '',
        '### Active SQLite Database Schema and Sample Data',
        'The following tables and sample rows currently exist in the active SQLite database:',
        '\`\`\`json',
        JSON.stringify(schemaDetails, null, 2),
        '\`\`\`'
      );
    }

    lines.push(
      '',
      '### Example Component Skeleton',
      '\`\`\`tsx',
      "import React, { useState, useEffect } from 'react';",
      '',
      'export default function ProFormaComponent({ gaw }) {',
      '  const [records, setRecords] = useState([]);',
      "  const [currentTheme, setCurrentTheme] = useState(gaw.theme || 'vs-dark');",
      "  const isDark = currentTheme === 'vs-dark';",
      '',
      '  const loadData = () => {',
      '    try {',
      "      const data = gaw.db.queryObjects('SELECT * FROM customers LIMIT 10;');",
      '      setRecords(data || []);',
      '    } catch (err) {',
      "      gaw.toast?.error('Query failed: ' + err.message);",
      '    }',
      '  };',
      '',
      '  useEffect(() => {',
      '    loadData();',
      "    const unsubDb = gaw.eventBus?.on('db_changed', loadData);",
      "    const unsubTheme = gaw.eventBus?.on('theme_changed', (th) => {",
      "      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);",
      '    });',
      '    return () => {',
      '      if (unsubDb) unsubDb();',
      '      if (unsubTheme) unsubTheme();',
      '    };',
      '  }, []);',
      '',
      '  return (',
      '    <div className={"p-6 min-h-full " + (isDark ? "bg-slate-900 text-slate-100" : "bg-slate-50 text-slate-900")}>',
      '      <h1 className="text-xl font-bold">Pro-Forma Component Header</h1>',
      '      <p className="text-xs text-slate-400 mt-1">Total Loaded Records: {records.length}</p>',
      '    </div>',
      '  );',
      '}',
      '\`\`\`',
      '',
      '### Guidelines',
      '1. Return only clean TSX source code inside a typescript code block.',
      '2. Support both dark and light themes using Tailwind CSS utilities, favoring blue, green, and red accents.',
      "3. Execute database mutations with gaw.db.run() and emit 'db_changed' on gaw.eventBus."
    );

    return lines.join('\\n');
  }, [customGoal, includeSchema, includeLiveApiTypes, liveGawTypes, runtimeInfo, schemaDetails, apiVersion]);

  const copyText = (text: string, targetId: string, toastLabel: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      gaw.toast?.error?.('Clipboard API is unavailable in this browser context.');
      return;
    }
    navigator.clipboard.writeText(text)
      .then(() => {
        setCopiedTarget(targetId);
        gaw.toast?.success(toastLabel + ' copied to clipboard.');
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          setCopiedTarget((prev) => (prev === targetId ? null : prev));
          copyTimerRef.current = null;
        }, 2500);
      })
      .catch(() => {
        gaw.toast?.error?.('Failed to copy ' + toastLabel + ' to clipboard.');
      });
  };

  const tabs = [
    { id: 'prompt', label: 'Prompt Builder', icon: Sparkles },
    { id: 'types', label: 'API Types (gaw.d.ts)', icon: FileCode },
    { id: 'runtime', label: 'Runtime Stack (package.json)', icon: Package },
  ];

  return (
    <div className={'p-6 max-w-5xl mx-auto space-y-6 pb-28 select-text ' + (isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900')}>
      {/* Header Banner */}
      <div className={'p-6 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-4 ' + (
        isDark
          ? 'bg-gradient-to-r from-blue-950/90 to-slate-900 border-blue-800/50'
          : 'bg-gradient-to-r from-blue-50 to-emerald-50 border-blue-200'
      )}>
        <div className="flex items-start gap-3">
          <div className={'p-2.5 rounded-xl border flex-shrink-0 ' + (
            isDark ? 'bg-blue-600/20 border-blue-500/30 text-sky-300' : 'bg-blue-100 border-blue-200 text-blue-700'
          )}>
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className={'text-xl font-bold tracking-tight ' + (isDark ? 'text-white' : 'text-slate-900')}>
              AI Spec and API Reference
            </h1>
            <p className={'text-xs mt-1 ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
              Build schema-aware AI prompts, inspect live Gawkyy TypeScript API definitions (gaw.d.ts), and view the runtime libraries available to components.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={'px-3 py-1 rounded-full text-xs font-semibold border font-mono ' + (
            isDark
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
              : 'bg-emerald-100 text-emerald-800 border-emerald-300'
          )}>
            API v{apiVersion}
          </span>
          <span className={'px-3 py-1 rounded-full text-xs font-semibold border font-mono ' + (
            isDark
              ? 'bg-blue-500/20 text-sky-300 border-blue-500/30'
              : 'bg-blue-100 text-blue-800 border-blue-300'
          )}>
            Runtime v{runtimeInfo.version || '1.5.8'}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ' + (
                isActive
                  ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                  : isDark
                  ? 'bg-slate-950/80 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <IconComp className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Prompt Builder */}
      {activeTab === 'prompt' && (
        <div className="space-y-6">
          {/* Step 1: Feature Goal and Prompt Context Controls */}
          <div className={'p-5 rounded-2xl border space-y-4 shadow-sm ' + (
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <h2 className={'text-sm font-bold ' + (isDark ? 'text-sky-400' : 'text-blue-700')}>
              1. Describe Your Desired Component Feature
            </h2>
            <textarea
              rows={3}
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              placeholder="Describe the component logic, layout, filters, or SQLite queries..."
              className={'w-full px-3.5 py-2.5 rounded-xl text-xs border focus:outline-none focus:border-blue-500 ' + (
                isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              )}
            />

            {/* Prompt Context Toggles */}
            <div className={'flex flex-wrap items-center justify-between gap-3 pt-2 border-t text-xs ' + (
              isDark ? 'border-slate-800' : 'border-slate-200'
            )}>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeLiveApiTypes}
                    onChange={(e) => setIncludeLiveApiTypes(e.target.checked)}
                    className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                  />
                  <span className={'font-medium ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                    Include full live API types (gaw.d.ts)
                  </span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSchema}
                    onChange={(e) => setIncludeSchema(e.target.checked)}
                    className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                  />
                  <span className={'font-medium ' + (isDark ? 'text-slate-200' : 'text-slate-800')}>
                    Include active database schema and sample rows
                  </span>
                </label>

                {includeSchema && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSystemTables}
                      onChange={(e) => setIncludeSystemTables(e.target.checked)}
                      className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                    />
                    <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                      Include system tables (t_gaw_*)
                    </span>
                  </label>
                )}
              </div>

              <span className={'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border ' + (
                includeSchema
                  ? isDark
                    ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-400'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              )}>
                <Database className="w-3 h-3" />
                <span>
                  {includeSchema
                    ? schemaDetails.length + (schemaDetails.length === 1 ? ' table included' : ' tables included')
                    : 'Schema excluded'}
                </span>
              </span>
            </div>
          </div>

          {/* Step 2: Pre-Engineered Prompt Exporter */}
          <div className={'p-5 rounded-2xl border space-y-4 shadow-sm ' + (
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={'text-sm font-bold ' + (isDark ? 'text-emerald-400' : 'text-emerald-700')}>
                2. Pre-Engineered AI Prompt (Ready for Gemini, Claude, or ChatGPT)
              </h2>
              <button
                type="button"
                onClick={() => copyText(generatedPrompt, 'prompt', 'AI Prompt')}
                className={'flex items-center gap-2 px-4 py-2 rounded-xl text-white font-semibold text-xs transition shadow cursor-pointer active:scale-95 ' + (
                  copiedTarget === 'prompt' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
                )}
              >
                {copiedTarget === 'prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTarget === 'prompt' ? 'Copied to Clipboard!' : 'Copy AI Prompt'}</span>
              </button>
            </div>

            <div className={'p-4 rounded-xl border text-xs font-mono overflow-auto max-h-96 whitespace-pre-wrap ' + (
              isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
            )}>
              {generatedPrompt}
            </div>

            <div className={'p-4 rounded-xl border space-y-1.5 text-xs ' + (
              isDark ? 'bg-blue-950/30 border-blue-500/20 text-sky-200' : 'bg-blue-50 border-blue-200 text-blue-900'
            )}>
              <span className="font-bold">How to use this prompt:</span>
              <p>1. Click <strong>Copy AI Prompt</strong> above.</p>
              <p>2. Paste it into <strong>Google Gemini, Claude, or ChatGPT</strong>.</p>
              <p>3. Copy the generated TSX code block and paste it directly into <strong>Gawkyy IDE</strong> as a new component.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Live API Types (gaw.d.ts) */}
      {activeTab === 'types' && (
        <div className={'p-5 rounded-2xl border space-y-4 shadow-sm ' + (
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
        )}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={'text-sm font-bold flex items-center gap-2 flex-wrap ' + (isDark ? 'text-sky-400' : 'text-blue-700')}>
                <FileCode className="w-4 h-4" />
                <span>Live Gawkyy TypeScript Definitions (gaw.d.ts)</span>
                <span className={'px-2 py-0.5 rounded-full text-[11px] font-mono border ' + (
                  isDark
                    ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                )}>
                  API v{apiVersion}
                </span>
              </h2>
              <p className={'text-xs mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                This read-only reference reflects the exact TypeScript interfaces injected into Monaco IDE for autocomplete and type checking across all Gawkyy components.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(liveGawTypes, 'types', 'gaw.d.ts')}
              className={'flex items-center gap-2 px-4 py-2 rounded-xl text-white font-semibold text-xs transition shadow cursor-pointer active:scale-95 ' + (
                copiedTarget === 'types' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
              )}
            >
              {copiedTarget === 'types' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedTarget === 'types' ? 'Copied gaw.d.ts!' : 'Copy gaw.d.ts'}</span>
            </button>
          </div>

          {/* Search bar for filtering API type lines */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className={'w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ' + (isDark ? 'text-slate-400' : 'text-slate-500')} />
              <input
                type="text"
                value={typesSearch}
                onChange={(e) => setTypesSearch(e.target.value)}
                placeholder="Filter gaw.d.ts (for example: queryObjects, bridge, ideActions, Window)..."
                className={'w-full pl-9 pr-8 py-2 rounded-xl text-xs border focus:outline-none focus:border-blue-500 ' + (
                  isDark ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-500'
                )}
              />
              {typesSearch && (
                <button
                  type="button"
                  onClick={() => setTypesSearch('')}
                  title="Clear filter"
                  className={'absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded cursor-pointer ' + (
                    isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                  )}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <span className={'px-2.5 py-1 rounded-full text-[11px] font-mono border ' + (
              isDark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'
            )}>
              {typesSearch.trim()
                ? filteredGawTypesLines.length + ' of ' + gawTypesLines.length + ' lines matching'
                : gawTypesLines.length + ' lines'}
            </span>
          </div>

          {/* Numbered read-only code viewer */}
          <div className={'rounded-xl border overflow-auto max-h-[540px] font-mono text-xs ' + (
            isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
          )}>
            {filteredGawTypesLines.length === 0 ? (
              <div className={'p-6 text-center text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                No lines in gaw.d.ts match "{typesSearch}".
              </div>
            ) : (
              <div className="p-3 space-y-0.5">
                {filteredGawTypesLines.map((entry) => (
                  <div key={entry.lineNumber} className="flex items-start gap-3 leading-5">
                    <span className={'w-10 text-right flex-shrink-0 ' + (isDark ? 'text-slate-600' : 'text-slate-400')}>
                      {entry.lineNumber}
                    </span>
                    <span className="whitespace-pre-wrap break-words flex-1">{entry.text || ' '}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Runtime Stack (package.json) */}
      {activeTab === 'runtime' && (
        <div className="space-y-6">
          {/* Runtime Stack Cards */}
          <div className={'p-5 rounded-2xl border space-y-4 shadow-sm ' + (
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <div>
              <h2 className={'text-sm font-bold flex items-center gap-2 ' + (isDark ? 'text-sky-400' : 'text-blue-700')}>
                <Package className="w-4 h-4" />
                <span>Available Component Runtime Libraries</span>
              </h2>
              <p className={'text-xs mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Gawkyy components run inside the browser with these core packages pre-loaded—no npm install or build server is required.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(runtimeInfo.runtimeStack || []).map((pkg) => (
                <div
                  key={pkg.name}
                  className={'p-3.5 rounded-xl border flex flex-col justify-between gap-1.5 ' + (
                    isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={'font-mono text-xs font-bold ' + (isDark ? 'text-sky-300' : 'text-blue-700')}>
                      {pkg.name}
                    </span>
                    <span className={'px-2 py-0.5 rounded-full text-[11px] font-mono border ' + (
                      isDark
                        ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    )}>
                      {pkg.version}
                    </span>
                  </div>
                  <p className={'text-xs leading-relaxed ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                    {pkg.role}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Copyable package.json block */}
          <div className={'p-5 rounded-2xl border space-y-4 shadow-sm ' + (
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
          )}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className={'text-sm font-bold ' + (isDark ? 'text-emerald-400' : 'text-emerald-700')}>
                  Runtime Manifest (package.json)
                </h2>
                <p className={'text-xs mt-1 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                  Read-only JSON summary synced with the current Gawkyy runtime version ({runtimeInfo.version || '1.5.8'}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(formattedPackageJson, 'package', 'package.json')}
                className={'flex items-center gap-2 px-4 py-2 rounded-xl text-white font-semibold text-xs transition shadow cursor-pointer active:scale-95 ' + (
                  copiedTarget === 'package' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
                )}
              >
                {copiedTarget === 'package' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTarget === 'package' ? 'Copied package.json!' : 'Copy package.json'}</span>
              </button>
            </div>

            <pre className={'p-4 rounded-xl border text-xs font-mono overflow-auto max-h-96 whitespace-pre ' + (
              isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
            )}>
              {formattedPackageJson}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
`;

export const DEFAULT_SPREADSHEET_STUDIO_PLUGIN_CODE = `import React, { useState, useEffect, useMemo } from 'react';

export default function SpreadsheetStudioPlugin({ gaw }) {
  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw?.theme || 'vs-dark';
  });
  const [dbVersion, setDbVersion] = useState(0);

  const isDark = currentTheme === 'vs-dark';

  useEffect(() => {
    const unsubTheme = gaw?.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    const unsubDb = gaw?.eventBus?.on('db_changed', () => {
      setDbVersion((v) => v + 1);
    });
    return () => {
      if (unsubTheme) unsubTheme();
      if (unsubDb) unsubDb();
    };
  }, [gaw?.eventBus]);

  // Convert 0-based column index to letter (A, B, ..., Z, AA, AB...)
  const colToLetter = (colIndex) => {
    let letter = '';
    let temp = colIndex;
    while (temp >= 0) {
      letter = String.fromCharCode((temp % 26) + 65) + letter;
      temp = Math.floor(temp / 26) - 1;
    }
    return letter;
  };

  // Convert letter to 0-based column index
  const letterToCol = (letter) => {
    let col = 0;
    for (let i = 0; i < letter.length; i++) {
      col = col * 26 + (letter.charCodeAt(i) - 64);
    }
    return col - 1;
  };

  // State: Source table dropdown selection
  const [selectedSource, setSelectedSource] = useState('customers');
  const [sourceInfo, setSourceInfo] = useState(null);

  // Sheets data structure
  const [sheets, setSheets] = useState([
    {
      id: 'sheet_1',
      name: 'Sheet1',
      rows: 35,
      cols: 14,
      data: {} // key "row_col", e.g. "0_0" for A1
    }
  ]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const activeSheet = sheets[activeSheetIdx] || sheets[0];

  // Cell Selection & Editing
  const [selectedCell, setSelectedCell] = useState({ row: 0, col: 0 });

  // Check for pre-loaded dataset passed via gaw.spreadsheetPendingData
  useEffect(() => {
    const pending = gaw?.spreadsheetPendingData || (gaw && gaw.initialSheets);
    if (pending) {
      const cols = pending.columns || (pending[0] && pending[0].columns) || [];
      const vals = pending.values || (pending[0] && pending[0].values) || [];
      const sheetTitle = pending.sheetName || (pending[0] && pending[0].name) || 'Query Results';

      const sheetData = {};
      cols.forEach((cName, cIdx) => {
        sheetData['0_' + cIdx] = {
          raw: cName,
          isBold: true,
          bgColor: '#1e293b',
          textColor: '#f8fafc'
        };
      });

      vals.forEach((row, rIdx) => {
        row.forEach((cellVal, cIdx) => {
          const num = Number(cellVal);
          const isNum = !isNaN(num) && cellVal !== '' && cellVal !== null;
          sheetData[(rIdx + 1) + '_' + cIdx] = {
            raw: cellVal,
            formatType: isNum ? 'decimal' : 'text'
          };
        });
      });

      setSheets([
        {
          id: 'sheet_pending',
          name: sheetTitle,
          rows: Math.max(vals.length + 5, 30),
          cols: Math.max(cols.length, 12),
          data: sheetData
        }
      ]);
      setSourceInfo({ name: sheetTitle, returnTabId: pending.returnTabId });
      if (gaw) gaw.spreadsheetPendingData = null;
    }
  }, [gaw]);

  // Load database tables (refreshes automatically when db_changed fires)
  const tables = useMemo(() => {
    try {
      return gaw?.db?.getTables() || gaw?.db?.getSchema()?.map(s => s.name) || ['customers', 'products', 'orders'];
    } catch (e) {
      return ['customers', 'products', 'orders'];
    }
  }, [gaw?.db, dbVersion]);

  // Populate sheet from selected database table
  const loadTableIntoSheet = (tableName) => {
    try {
      const safeTable = String(tableName || '').replace(/"/g, '""');
      const res = gaw?.db?.getTableData ? gaw.db.getTableData(tableName, 50) : gaw.db.query('SELECT * FROM "' + safeTable + '" LIMIT 50;');
      if (!res || !res.columns) return;

      const sheetData = {};
      res.columns.forEach((colName, cIdx) => {
        sheetData['0_' + cIdx] = {
          raw: colName,
          isBold: true,
          bgColor: '#1e293b',
          textColor: '#f8fafc'
        };
      });

      res.values.forEach((row, rIdx) => {
        row.forEach((cellVal, cIdx) => {
          const num = Number(cellVal);
          const isNum = !isNaN(num) && cellVal !== '' && cellVal !== null;
          sheetData[(rIdx + 1) + '_' + cIdx] = {
            raw: cellVal,
            formatType: isNum ? 'decimal' : 'text'
          };
        });
      });

      setSheets([
        {
          id: 'sheet_' + tableName,
          name: tableName,
          rows: Math.max(res.values.length + 5, 35),
          cols: Math.max(res.columns.length, 12),
          data: sheetData
        }
      ]);
      setSourceInfo(null);
      gaw?.toast?.success('Loaded table "' + tableName + '" into spreadsheet matrix.');
    } catch (err) {
      gaw?.toast?.error('Failed to load table: ' + (err.message || String(err)));
    }
  };

  const selectedKey = selectedCell.row + '_' + selectedCell.col;
  const currentCellObj = activeSheet.data[selectedKey] || { raw: '' };

  // Safe recursive-descent arithmetic evaluator for spreadsheet formulas (no eval or Function)
  const evaluateArithmeticExpr = (exprStr, visited) => {
    const tokens = [];
    let i = 0;
    while (i < exprStr.length) {
      const ch = exprStr[i];
      if (/\\s/.test(ch)) {
        i += 1;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let numStr = '';
        while (i < exprStr.length && /[0-9.]/.test(exprStr[i])) {
          numStr += exprStr[i];
          i += 1;
        }
        const parsed = Number(numStr);
        if (!Number.isFinite(parsed)) return '#ERROR!';
        tokens.push({ type: 'num', value: parsed });
        continue;
      }
      if (/[A-Z]/.test(ch)) {
        let letters = '';
        while (i < exprStr.length && /[A-Z]/.test(exprStr[i])) {
          letters += exprStr[i];
          i += 1;
        }
        let digits = '';
        while (i < exprStr.length && /[0-9]/.test(exprStr[i])) {
          digits += exprStr[i];
          i += 1;
        }
        if (!digits) return '#ERROR!';
        const refKey = (parseInt(digits, 10) - 1) + '_' + letterToCol(letters);
        const resolved = evaluateRawNumeric(refKey, visited);
        if (typeof resolved === 'string') return resolved;
        tokens.push({ type: 'num', value: resolved });
        continue;
      }
      if ('+-*/()'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i += 1;
        continue;
      }
      return '#ERROR!';
    }

    let pos = 0;
    const parseExpr = () => {
      let left = parseTerm();
      if (typeof left === 'string') return left;
      while (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos].value === '+' || tokens[pos].value === '-')) {
        const op = tokens[pos++].value;
        const right = parseTerm();
        if (typeof right === 'string') return right;
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };
    const parseTerm = () => {
      let left = parseFactor();
      if (typeof left === 'string') return left;
      while (pos < tokens.length && tokens[pos].type === 'op' && (tokens[pos].value === '*' || tokens[pos].value === '/')) {
        const op = tokens[pos++].value;
        const right = parseFactor();
        if (typeof right === 'string') return right;
        if (op === '/') {
          if (right === 0) return '#DIV/0!';
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    };
    const parseFactor = () => {
      if (pos >= tokens.length) return '#ERROR!';
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        pos += 1;
        const inner = parseFactor();
        if (typeof inner === 'string') return inner;
        return tok.value === '-' ? -inner : inner;
      }
      if (tok.type === 'op' && tok.value === '(') {
        pos += 1;
        const inner = parseExpr();
        if (typeof inner === 'string') return inner;
        if (pos >= tokens.length || tokens[pos].type !== 'op' || tokens[pos].value !== ')') return '#ERROR!';
        pos += 1;
        return inner;
      }
      if (tok.type === 'num') {
        pos += 1;
        return tok.value;
      }
      return '#ERROR!';
    };

    const result = parseExpr();
    if (typeof result === 'string') return result;
    if (pos !== tokens.length || !Number.isFinite(result)) return '#ERROR!';
    return result;
  };

  // Resolve a cell key recursively to a numeric value (or error string) with cycle protection
  const evaluateRawNumeric = (cellKey, visited) => {
    if (visited.has(cellKey)) return '#CYCLE!';
    const target = activeSheet.data[cellKey];
    if (!target || target.raw === null || target.raw === undefined || target.raw === '') return 0;
    const rawStr = String(target.raw).trim();
    if (!rawStr.startsWith('=')) {
      const n = Number(rawStr);
      return Number.isFinite(n) ? n : 0;
    }
    const nextVisited = new Set(visited);
    nextVisited.add(cellKey);
    const val = evaluateFormulaNumeric(rawStr.slice(1).toUpperCase().trim(), nextVisited);
    return val;
  };

  const evaluateFormulaNumeric = (formula, visited) => {
    const rangeMatch = formula.match(/^(SUM|AVERAGE|AVG|COUNT|MIN|MAX)\\(([A-Z]+)(\\d+):([A-Z]+)(\\d+)\\)$/);
    if (rangeMatch) {
      const [, func, startColLet, startRowStr, endColLet, endRowStr] = rangeMatch;
      const startC = letterToCol(startColLet);
      const endC = letterToCol(endColLet);
      const startR = parseInt(startRowStr, 10) - 1;
      const endR = parseInt(endRowStr, 10) - 1;

      const numbers = [];
      for (let r = Math.min(startR, endR); r <= Math.max(startR, endR); r++) {
        for (let c = Math.min(startC, endC); c <= Math.max(startC, endC); c++) {
          const refKey = r + '_' + c;
          const refCell = activeSheet.data[refKey];
          if (!refCell || refCell.raw === null || refCell.raw === undefined || refCell.raw === '') continue;
          const refStr = String(refCell.raw).trim();
          if (refStr.startsWith('=')) {
            const evaluated = evaluateRawNumeric(refKey, visited);
            if (typeof evaluated === 'string') return evaluated;
            if (Number.isFinite(evaluated)) numbers.push(evaluated);
          } else {
            const num = Number(refStr);
            if (Number.isFinite(num)) numbers.push(num);
          }
        }
      }

      if (func === 'SUM') return numbers.reduce((a, b) => a + b, 0);
      if (func === 'AVERAGE' || func === 'AVG') return numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 0;
      if (func === 'COUNT') return numbers.length;
      if (func === 'MIN') return numbers.length ? Math.min(...numbers) : 0;
      if (func === 'MAX') return numbers.length ? Math.max(...numbers) : 0;
      return 0;
    }

    // Support cell-reference arithmetic formulas such as =A1+B1, =(A2*B2)-C2
    if (/^[0-9A-Z.+\\-*/()\\s]+$/.test(formula)) {
      return evaluateArithmeticExpr(formula, visited);
    }
    return null;
  };

  // Evaluate cell values & formulas (supports nested formulas, arithmetic, and cycle detection)
  const evaluateCellValue = (cell, currentCellKey) => {
    if (!cell || cell.raw === null || cell.raw === undefined) return '';
    const rawStr = String(cell.raw);

    const formatNumber = (numVal, fallbackText) => {
      if (!Number.isFinite(numVal)) return fallbackText;
      if (cell.formatType === 'currency') {
        return '$' + numVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
      if (cell.formatType === 'percent') {
        return (numVal * 100).toFixed(1) + '%';
      }
      return String(numVal);
    };

    if (!rawStr.startsWith('=')) {
      if (cell.formatType === 'currency' || cell.formatType === 'percent') {
        return formatNumber(Number(cell.raw), rawStr);
      }
      return rawStr;
    }

    try {
      const visited = new Set();
      if (currentCellKey) visited.add(currentCellKey);
      const formula = rawStr.slice(1).toUpperCase().trim();
      const result = evaluateFormulaNumeric(formula, visited);
      if (result === null) return rawStr;
      if (typeof result === 'string') return result;
      return formatNumber(result, String(result));
    } catch (e) {
      return '#ERROR!';
    }
  };

  // Update selected cell content
  const updateSelectedCell = (val) => {
    const nextData = { ...activeSheet.data };
    const num = Number(val);
    const isNum = !isNaN(num) && val !== '' && !val.startsWith('=');
    nextData[selectedKey] = {
      ...currentCellObj,
      raw: val,
      formatType: isNum ? (currentCellObj.formatType || 'decimal') : 'text'
    };
    const nextSheets = sheets.map((s, idx) => (idx === activeSheetIdx ? { ...s, data: nextData } : s));
    setSheets(nextSheets);
  };

  // Cell Formatting Toggles
  const updateSelectedCellFormat = (updates) => {
    const nextData = { ...activeSheet.data };
    nextData[selectedKey] = { ...currentCellObj, ...updates };
    const nextSheets = sheets.map((s, idx) => (idx === activeSheetIdx ? { ...s, data: nextData } : s));
    setSheets(nextSheets);
  };

  // Export CSV
  const handleExportCSV = () => {
    const rowsList = [];
    for (let r = 0; r < activeSheet.rows; r++) {
      const rowVals = [];
      let rowHasData = false;
      for (let c = 0; c < activeSheet.cols; c++) {
        const cellKey = r + '_' + c;
        const val = evaluateCellValue(activeSheet.data[cellKey], cellKey);
        if (val) rowHasData = true;
        rowVals.push('"' + String(val).replace(/"/g, '""') + '"');
      }
      if (rowHasData || r === 0) rowsList.push(rowVals.join(','));
    }
    const blob = new Blob([rowsList.join('\\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (activeSheet.name || 'spreadsheet') + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    gaw?.toast?.success('Exported ' + activeSheet.name + ' to CSV!');
  };

  // Return to Query/Table view
  const handleReturnToSource = () => {
    if (gaw?.navigation?.openPreviousTab) {
      gaw.navigation.openPreviousTab();
    } else if (gaw?.returnToPreviousIDETab && sourceInfo?.returnTabId) {
      gaw.returnToPreviousIDETab(sourceInfo.returnTabId);
    } else {
      gaw?.navigation?.openQuery('SELECT * FROM customers;');
    }
  };

  return (
    <div className={'flex flex-col h-full w-full overflow-hidden ' + (isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-800')}>
      {/* Top Navigation & Action Header */}
      <div className={'flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b flex-shrink-0 ' + (
        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      )}>
        <div className="flex items-center gap-3">
          {sourceInfo && (
            <button
              onClick={handleReturnToSource}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow transition cursor-pointer"
              title="Return to original Query or Table view in IDE"
            >
              <span>← Return to Query or Table View</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight text-emerald-400">📊 Spreadsheet Studio</span>
            {sourceInfo && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Source: {sourceInfo.name}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Load DB Table:</span>
            <select
              value={selectedSource}
              onChange={(e) => {
                setSelectedSource(e.target.value);
                loadTableIntoSheet(e.target.value);
              }}
              className={'px-2.5 py-1 rounded-lg border text-xs font-semibold focus:outline-none ' + (
                isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              )}
            >
              {tables.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Formula & Formatting Toolbar */}
      <div className={'flex flex-wrap items-center gap-2 px-4 py-2 border-b text-xs flex-shrink-0 ' + (
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
      )}>
        {/* Cell Coordinate Display */}
        <div className={'px-2.5 py-1 rounded font-mono font-bold text-xs border text-center min-w-[50px] ' + (
          isDark ? 'bg-slate-950 border-slate-800 text-emerald-400' : 'bg-white border-slate-300 text-emerald-600'
        )}>
          {colToLetter(selectedCell.col)}{selectedCell.row + 1}
        </div>

        <span className="text-slate-500 font-bold">fx</span>

        {/* Formula Bar Input Box */}
        <input
          type="text"
          value={currentCellObj.raw ?? ''}
          onChange={(e) => updateSelectedCell(e.target.value)}
          placeholder="Enter value or formula (e.g. =SUM(A1:A10), =AVERAGE(B1:B5))"
          className={'flex-1 min-w-[200px] px-3 py-1 rounded border font-mono text-xs focus:outline-none focus:border-blue-500 ' + (
            isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
          )}
        />

        {/* Formatting Controls */}
        <div className={'flex items-center gap-1 border-l pl-2 ' + (isDark ? 'border-slate-700' : 'border-slate-300')}>
          <button
            onClick={() => updateSelectedCellFormat({ isBold: !currentCellObj.isBold })}
            className={'px-2 py-1 rounded font-bold border cursor-pointer ' + (
              currentCellObj.isBold ? 'bg-blue-600 text-white border-blue-500' : (isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700')
            )}
            title="Bold"
          >
            B
          </button>
          <button
            onClick={() => updateSelectedCellFormat({ isItalic: !currentCellObj.isItalic })}
            className={'px-2 py-1 rounded italic border cursor-pointer ' + (
              currentCellObj.isItalic ? 'bg-blue-600 text-white border-blue-500' : (isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700')
            )}
            title="Italic"
          >
            I
          </button>
          <button
            onClick={() => updateSelectedCellFormat({ formatType: currentCellObj.formatType === 'currency' ? 'decimal' : 'currency' })}
            className={'px-2 py-1 rounded border font-mono cursor-pointer ' + (
              currentCellObj.formatType === 'currency' ? 'bg-emerald-600 text-white border-emerald-500' : (isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700')
            )}
            title="Currency Format ($)"
          >
            $
          </button>
          <button
            onClick={() => updateSelectedCellFormat({ formatType: currentCellObj.formatType === 'percent' ? 'decimal' : 'percent' })}
            className={'px-2 py-1 rounded border font-mono cursor-pointer ' + (
              currentCellObj.formatType === 'percent' ? 'bg-emerald-600 text-white border-emerald-500' : (isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700')
            )}
            title="Percent Format (%)"
          >
            %
          </button>
        </div>

        {/* Formula Helper Shortcuts */}
        <div className={'flex items-center gap-1 border-l pl-2 text-[11px] font-mono ' + (isDark ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-600')}>
          <span>Formulas:</span>
          {['=SUM(A1:A10)', '=AVG(B1:B10)', '=COUNT(A1:A10)'].map((fStr) => (
            <button
              key={fStr}
              onClick={() => updateSelectedCell(fStr)}
              className={'px-1.5 py-0.5 rounded border cursor-pointer transition ' + (
                isDark
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  : 'bg-white hover:bg-slate-200 text-slate-700 border-slate-300'
              )}
            >
              {fStr.split('(')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid View */}
      <div className="flex-1 overflow-auto relative min-h-0">
        <table className="w-full border-collapse text-xs select-text">
          <thead className="sticky top-0 z-10">
            <tr className={isDark ? 'bg-slate-950 text-slate-400 border-b border-slate-800' : 'bg-slate-200 text-slate-700 border-b border-slate-300'}>
              <th className={'w-12 py-1.5 px-2 text-center font-mono font-bold border-r ' + (isDark ? 'border-slate-800 bg-slate-950 text-slate-400' : 'border-slate-300 bg-slate-200 text-slate-700')}>#</th>
              {Array.from({ length: activeSheet.cols }).map((_, colIdx) => (
                <th key={colIdx} className={'py-1.5 px-3 min-w-[100px] text-center font-mono font-bold border-r ' + (isDark ? 'border-slate-800/60' : 'border-slate-300')}>
                  {colToLetter(colIdx)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={'divide-y ' + (isDark ? 'divide-slate-800/60' : 'divide-slate-200')}>
            {Array.from({ length: activeSheet.rows }).map((_, rowIdx) => (
              <tr key={rowIdx} className={isDark ? 'hover:bg-slate-800/30' : 'hover:bg-slate-100/50'}>
                {/* Row Header Number */}
                <td className={'py-1 px-2 text-center font-mono text-[10px] font-bold border-r sticky left-0 z-10 ' + (
                  isDark ? 'bg-slate-950 text-slate-500 border-slate-800/80' : 'bg-slate-100 text-slate-600 border-slate-300'
                )}>
                  {rowIdx + 1}
                </td>

                {/* Cells in Row */}
                {Array.from({ length: activeSheet.cols }).map((_, colIdx) => {
                  const cellKey = rowIdx + '_' + colIdx;
                  const cellObj = activeSheet.data[cellKey];
                  const evaluated = evaluateCellValue(cellObj, cellKey);
                  const isSelected = selectedCell.row === rowIdx && selectedCell.col === colIdx;

                  const cellStyle: Record<string, any> = {};
                  if (cellObj?.isBold) cellStyle.fontWeight = 'bold';
                  if (cellObj?.isItalic) cellStyle.fontStyle = 'italic';
                  if (cellObj?.bgColor) cellStyle.backgroundColor = cellObj.bgColor;
                  if (cellObj?.textColor) cellStyle.color = cellObj.textColor;

                  return (
                    <td
                      key={colIdx}
                      onClick={() => setSelectedCell({ row: rowIdx, col: colIdx })}
                      style={cellStyle}
                      className={'py-1 px-2 border-r font-mono text-xs cursor-pointer overflow-hidden max-w-[150px] truncate transition ' + (
                        isDark ? 'border-slate-800/40 ' : 'border-slate-200 '
                      ) + (
                        isSelected ? (isDark ? 'ring-2 ring-blue-500 bg-blue-950/40' : 'ring-2 ring-blue-600 bg-blue-50') : ''
                      )}
                    >
                      {evaluated}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sheet Tabs Footer */}
      <div className={'flex items-center justify-between px-4 py-1.5 border-t text-xs flex-shrink-0 ' + (
        isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
      )}>
        <div className="flex items-center gap-1 overflow-x-auto">
          {sheets.map((sheet, sIdx) => (
            <button
              key={sheet.id}
              onClick={() => setActiveSheetIdx(sIdx)}
              className={'px-3 py-1 rounded-t border-t border-x font-semibold transition cursor-pointer ' + (
                sIdx === activeSheetIdx
                  ? (isDark ? 'bg-slate-900 border-slate-700 text-emerald-400' : 'bg-white border-slate-300 text-emerald-600')
                  : (isDark ? 'border-transparent text-slate-500 hover:text-slate-300' : 'border-transparent text-slate-500 hover:text-slate-800')
              )}
            >
              {sheet.name}
            </button>
          ))}
          <button
            onClick={() => {
              const newSheet = {
                id: 'sheet_' + Date.now(),
                name: 'Sheet' + (sheets.length + 1),
                rows: 35,
                cols: 14,
                data: {}
              };
              setSheets([...sheets, newSheet]);
              setActiveSheetIdx(sheets.length);
            }}
            className="px-2 py-1 text-xs font-bold hover:text-blue-400 cursor-pointer"
            title="Add New Sheet"
          >
            +
          </button>
        </div>

        <div className="text-[11px] font-mono">
          {activeSheet.name}: {activeSheet.rows} rows × {activeSheet.cols} cols
        </div>
      </div>
    </div>
  );
}
`;

export const DEFAULT_TOOLBARS_PLUGIN_CODE = `/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useMemo): https://react.dev/reference/react
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - Tailwind CSS Styling: https://tailwindcss.com/docs/styling-with-utility-classes
 */
import React, { useState, useEffect, useMemo } from 'react';
import * as LucideIcons from 'lucide-react';

// Curated gallery of widely used Lucide icons for quick browsing in the icon picker.
// Users can also type any exact Lucide icon export name directly to use any icon in lucide-react.
const CURATED_LUCIDE_ICONS = [
  'Save', 'SaveAll', 'FilePenLine', 'FilePlus', 'FilePlus2', 'FileCode2', 'FileJson', 'FileText',
  'FileSpreadsheet', 'FileSearch', 'Folder', 'FolderOpen', 'FolderTree', 'Archive', 'Trash2',
  'Play', 'Square', 'RefreshCw', 'RotateCcw', 'CheckCircle2', 'Check', 'X', 'XCircle', 'Plus',
  'PlusSquare', 'Minus', 'Eye', 'EyeOff', 'Columns2', 'PanelLeft', 'PanelTop', 'LayoutGrid',
  'Layout', 'Layers', 'Map', 'Maximize2', 'Minimize2', 'Sun', 'Moon', 'SunMoon', 'Sparkles',
  'Wand2', 'SlidersHorizontal', 'Settings', 'Settings2', 'Wrench', 'Hammer',
  'Search', 'Replace', 'Command', 'Keyboard', 'Hash', 'Code2', 'Terminal', 'MessageSquareCode',
  'Database', 'Table2', 'Cpu', 'HardDrive', 'HardDriveDownload', 'Cloud', 'Link2', 'Unlink2',
  'ScrollText', 'Blocks', 'Puzzle', 'AppWindow', 'Undo2', 'Redo2', 'Scissors', 'Copy',
  'ClipboardPaste', 'BoxSelect', 'Contrast', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ArrowUpFromLine', 'ArrowDownFromLine', 'ChevronLeft', 'ChevronRight', 'ChevronUp',
  'ChevronDown', 'Eraser', 'Bug', 'HelpCircle', 'Info', 'BookOpen', 'Bookmark', 'Star', 'Heart',
  'Flag', 'Bell', 'Zap', 'Flame', 'Shield', 'Lock', 'Unlock', 'Key', 'Filter', 'Download',
  'Upload', 'Share2', 'ExternalLink', 'Home', 'Compass', 'Globe', 'Clock', 'Calendar', 'Tag',
  'List', 'Grid', 'AlignLeft', 'Bold', 'Italic', 'Type', 'Palette', 'Pipette', 'CircleDot',
];

const ACTION_CATEGORIES = ['All', 'File', 'Edit', 'Bridge', 'View', 'Go', 'Run', 'Tools', 'Help'];

function isHexColor(val) {
  return typeof val === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

function getLucideIconComponent(name, actionId, isDark) {
  let target = name || 'CircleDot';
  if (actionId === 'view.toggleTheme' && target === 'SunMoon') {
    target = isDark ? 'Sun' : 'Moon';
  }
  const candidate = LucideIcons[target];
  if (
    typeof candidate === 'function' ||
    (candidate && typeof candidate === 'object' && Boolean(candidate.$$typeof))
  ) {
    return candidate;
  }
  return LucideIcons.CircleDot;
}

function isValidLucideIconName(name) {
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (trimmed === 'SunMoon') return true;
  const candidate = LucideIcons[trimmed];
  return (
    typeof candidate === 'function' ||
    (candidate && typeof candidate === 'object' && Boolean(candidate.$$typeof))
  );
}

export default function ToolbarManagerPlugin({ gaw }) {
  // Track theme in local state and subscribe to theme_changed so Light/Dark switches apply live
  const [currentTheme, setCurrentTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gaw_theme');
        if (stored === 'vs-light' || stored === 'vs-dark') return stored;
      } catch {
        // ignore storage errors
      }
    }
    return gaw?.theme || 'vs-dark';
  });

  useEffect(() => {
    const unsub = gaw.eventBus?.on('theme_changed', (th) => {
      if (th === 'vs-light' || th === 'vs-dark') setCurrentTheme(th);
    });
    return () => { if (unsub) unsub(); };
  }, [gaw.eventBus]);

  const isDark = currentTheme === 'vs-dark';
  const ideActions = gaw.ideActions;

  // Load shared action catalogue and colour presets from the host IDE bridge
  const catalogue = useMemo(() => {
    return ideActions?.getCatalogue ? ideActions.getCatalogue() : [];
  }, [ideActions]);

  const catalogueById = useMemo(() => {
    const map: Record<string, any> = {};
    for (let i = 0; i < catalogue.length; i += 1) {
      map[catalogue[i].id] = catalogue[i];
    }
    return map;
  }, [catalogue]);

  const colorPresets = useMemo(() => {
    return ideActions?.getColorPresets ? ideActions.getColorPresets() : [];
  }, [ideActions]);

  const colorPresetMap = useMemo(() => {
    const map: Record<string, any> = {};
    for (let i = 0; i < colorPresets.length; i += 1) {
      map[colorPresets[i].id] = colorPresets[i];
    }
    return map;
  }, [colorPresets]);

  // Active toolbar configuration state, kept in live sync with localStorage and the IDE toolbar strip
  const [config, setConfig] = useState(() => {
    if (ideActions?.getToolbarsConfig) {
      return ideActions.getToolbarsConfig();
    }
    return { version: 1, showGearButton: true, toolbars: [] };
  });

  const [selectedToolbarId, setSelectedToolbarId] = useState(() => {
    const initial = ideActions?.getToolbarsConfig ? ideActions.getToolbarsConfig() : null;
    return initial && initial.toolbars && initial.toolbars.length > 0 ? initial.toolbars[0].id : null;
  });

  // UI state for item customization drawer and always-visible menu action catalogue
  const [editingItemId, setEditingItemId] = useState(null);
  const [iconSearch, setIconSearch] = useState('');
  const [customIconInput, setCustomIconInput] = useState('');
  const [actionCategory, setActionCategory] = useState('All');
  const [actionSearch, setActionSearch] = useState('');

  // Keep synchronized if Builder Preferences are imported or reset externally
  useEffect(() => {
    const refreshFromHost = () => {
      if (!ideActions?.getToolbarsConfig) return;
      const latest = ideActions.getToolbarsConfig();
      setConfig(latest);
      setSelectedToolbarId((prev) => {
        if (prev && latest.toolbars.some((t) => t.id === prev)) return prev;
        return latest.toolbars.length > 0 ? latest.toolbars[0].id : null;
      });
    };
    const unsubToolbars = gaw.eventBus?.on('ide_toolbars_changed', refreshFromHost);
    const unsubPrefs = gaw.eventBus?.on('builder_prefs_changed', refreshFromHost);
    return () => {
      if (unsubToolbars) unsubToolbars();
      if (unsubPrefs) unsubPrefs();
    };
  }, [gaw.eventBus, ideActions]);

  // Persist every change immediately so the real IDE toolbar strip updates live
  const commitConfig = (nextConfig) => {
    if (ideActions?.saveToolbarsConfig) {
      const saved = ideActions.saveToolbarsConfig(nextConfig);
      setConfig(saved);
    } else {
      setConfig(nextConfig);
    }
  };

  const selectedToolbar = useMemo(() => {
    if (!config.toolbars || config.toolbars.length === 0) return null;
    return config.toolbars.find((t) => t.id === selectedToolbarId) || config.toolbars[0];
  }, [config.toolbars, selectedToolbarId]);

  // Group visible toolbars by row for the live preview strip at the top
  const previewRows = useMemo(() => {
    const grouped = new Map();
    const list = config.toolbars || [];
    for (let i = 0; i < list.length; i += 1) {
      const tb = list[i];
      if (!tb.visible || !tb.items || tb.items.length === 0) continue;
      const r = Number.isFinite(Number(tb.row)) ? Math.max(0, Math.floor(Number(tb.row))) : 0;
      const bucket = grouped.get(r) || [];
      bucket.push(tb);
      grouped.set(r, bucket);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [config.toolbars]);

  const maxRowIndex = useMemo(() => {
    let maxRow = 0;
    const list = config.toolbars || [];
    for (let i = 0; i < list.length; i += 1) {
      if (typeof list[i].row === 'number' && list[i].row > maxRow) {
        maxRow = list[i].row;
      }
    }
    return maxRow;
  }, [config.toolbars]);

  // --- Toolbar-level mutations ---
  const handleAddToolbar = () => {
    const nextNum = (config.toolbars?.length || 0) + 1;
    const newId = 'tb_custom_' + Date.now();
    const newToolbar = {
      id: newId,
      name: 'Toolbar ' + nextNum,
      visible: true,
      row: 0,
      items: [],
    };
    const nextConfig = {
      ...config,
      toolbars: [...(config.toolbars || []), newToolbar],
    };
    commitConfig(nextConfig);
    setSelectedToolbarId(newId);
    setEditingItemId(null);
    gaw.toast?.success?.('Created "' + newToolbar.name + '". Choose actions below to populate it.');
  };

  const updateToolbar = (toolbarId, updater) => {
    const nextToolbars = (config.toolbars || []).map((tb) =>
      tb.id === toolbarId ? updater(tb) : tb
    );
    commitConfig({ ...config, toolbars: nextToolbars });
  };

  const handleToggleToolbarVisible = (toolbarId) => {
    updateToolbar(toolbarId, (tb) => ({ ...tb, visible: !tb.visible }));
  };

  const handleMoveToolbar = (toolbarId, direction) => {
    const list = [...(config.toolbars || [])];
    const idx = list.findIndex((t) => t.id === toolbarId);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    commitConfig({ ...config, toolbars: list });
  };

  const handleDeleteToolbar = async (toolbar) => {
    const ok = await gaw.dialog?.confirm?.(
      'Delete toolbar "' + toolbar.name + '"? You can always recreate it or restore defaults later.'
    );
    if (!ok) return;
    const remaining = (config.toolbars || []).filter((t) => t.id !== toolbar.id);
    commitConfig({ ...config, toolbars: remaining });
    if (selectedToolbarId === toolbar.id) {
      setSelectedToolbarId(remaining.length > 0 ? remaining[0].id : null);
      setEditingItemId(null);
    }
    gaw.toast?.info?.('Deleted toolbar "' + toolbar.name + '".');
  };

  const handleResetAllToolbars = async () => {
    const ok = await gaw.dialog?.confirm?.(
      'Reset all toolbars back to the factory default layout? Any custom toolbars, icons, and colours will be replaced.'
    );
    if (!ok) return;
    if (ideActions?.resetToolbarsConfig) {
      const restored = ideActions.resetToolbarsConfig();
      setConfig(restored);
      setSelectedToolbarId(restored.toolbars?.[0]?.id || null);
      setEditingItemId(null);
      gaw.toast?.success?.('Toolbars reset to factory defaults.');
    }
  };

  const handleToggleGearButton = (checked) => {
    commitConfig({ ...config, showGearButton: checked });
  };

  // --- Item-level mutations inside the selected toolbar ---
  const handleAddActionItem = (actionDef) => {
    if (!selectedToolbar) return;
    const newItem = {
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'action',
      actionId: actionDef.id,
    };
    updateToolbar(selectedToolbar.id, (tb) => ({
      ...tb,
      items: [...tb.items, newItem],
    }));
    gaw.toast?.success?.('Added "' + actionDef.label + '" to ' + selectedToolbar.name + '.');
  };

  const handleAddSeparator = () => {
    if (!selectedToolbar) return;
    const newItem = {
      id: 'sep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'separator',
    };
    updateToolbar(selectedToolbar.id, (tb) => ({
      ...tb,
      items: [...tb.items, newItem],
    }));
  };

  const handleMoveItem = (itemId, direction) => {
    if (!selectedToolbar) return;
    updateToolbar(selectedToolbar.id, (tb) => {
      const items = [...tb.items];
      const idx = items.findIndex((i) => i.id === itemId);
      if (idx < 0) return tb;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= items.length) return tb;
      const temp = items[idx];
      items[idx] = items[targetIdx];
      items[targetIdx] = temp;
      return { ...tb, items };
    });
  };

  const handleRemoveItem = (itemId) => {
    if (!selectedToolbar) return;
    updateToolbar(selectedToolbar.id, (tb) => ({
      ...tb,
      items: tb.items.filter((i) => i.id !== itemId),
    }));
    if (editingItemId === itemId) setEditingItemId(null);
  };

  const handleUpdateItem = (itemId, patch) => {
    if (!selectedToolbar) return;
    updateToolbar(selectedToolbar.id, (tb) => ({
      ...tb,
      items: tb.items.map((item) => {
        if (item.id !== itemId) return item;
        const next = { ...item, ...patch };
        if (next.icon === '') delete next.icon;
        if (next.color === '') delete next.color;
        if (next.tooltip === '') delete next.tooltip;
        return next;
      }),
    }));
  };

  // Filtered action catalogue for the Add Action browser
  const filteredCatalogue = useMemo(() => {
    const q = actionSearch.trim().toLowerCase();
    return catalogue.filter((act) => {
      if (actionCategory !== 'All' && act.category !== actionCategory) return false;
      if (!q) return true;
      return (
        act.label.toLowerCase().includes(q) ||
        act.menuPath.toLowerCase().includes(q) ||
        act.description.toLowerCase().includes(q) ||
        act.id.toLowerCase().includes(q)
      );
    });
  }, [catalogue, actionCategory, actionSearch]);

  // Set of action IDs already present in the selected toolbar (for helpful visual badges)
  const presentActionIds = useMemo(() => {
    const set = new Set();
    if (selectedToolbar?.items) {
      for (let i = 0; i < selectedToolbar.items.length; i += 1) {
        const it = selectedToolbar.items[i];
        if (it.type === 'action' && it.actionId) set.add(it.actionId);
      }
    }
    return set;
  }, [selectedToolbar]);

  // Filtered Lucide icons for the inline icon picker
  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return CURATED_LUCIDE_ICONS;
    const curatedMatches = CURATED_LUCIDE_ICONS.filter((name) => name.toLowerCase().includes(q));
    if (curatedMatches.length >= 12) return curatedMatches;
    // Also search all exported Lucide icon names when the user searches for something specific
    const allKeys = Object.keys(LucideIcons).filter((key) => {
      if (key === 'default' || key === 'createLucideIcon' || key === 'icons') return false;
      if (key.endsWith('Icon')) return false;
      if (!/^[A-Z]/.test(key)) return false;
      return key.toLowerCase().includes(q);
    });
    const combined = Array.from(new Set([...curatedMatches, ...allKeys]));
    return combined.slice(0, 72);
  }, [iconSearch]);

  const renderStyledIcon = (iconName, colorKey, actionId, sizeClass) => {
    const IconComp = getLucideIconComponent(iconName, actionId, isDark);
    const customHex = isHexColor(colorKey) ? colorKey : undefined;
    const preset = colorPresetMap[colorKey] || colorPresetMap.default;
    const presetClass = preset ? (isDark ? preset.darkClass : preset.lightClass) : '';
    const shouldFillPlay = actionId === 'run.runQuery' && iconName === 'Play';

    return (
      <span
        style={customHex ? { color: customHex } : undefined}
        className={customHex ? '' : presetClass.split(' ')[0]}
      >
        <IconComp className={(sizeClass || 'w-4 h-4') + (shouldFillPlay ? ' fill-current' : '')} />
      </span>
    );
  };

  const WrenchIcon = LucideIcons.Wrench;
  const PlusIcon = LucideIcons.Plus;
  const EyeIcon = LucideIcons.Eye;
  const EyeOffIcon = LucideIcons.EyeOff;
  const TrashIcon = LucideIcons.Trash2;
  const ArrowUpIcon = LucideIcons.ArrowUp;
  const ArrowDownIcon = LucideIcons.ArrowDown;
  const RotateCcwIcon = LucideIcons.RotateCcw;
  const SearchIcon = LucideIcons.Search;
  const PaletteIcon = LucideIcons.Palette;
  const CheckIcon = LucideIcons.Check;
  const MinusIcon = LucideIcons.Minus;

  if (!ideActions) {
    return (
      <div className={'p-8 text-sm select-text ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
        Toolbar Manager requires the Gawkyy IDE Actions API. Open this component inside Gawkyy IDE.
      </div>
    );
  }

  return (
    <div
      className={
        'min-h-full p-5 sm:p-6 select-text font-sans ' +
        (isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900')
      }
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header Bar */}
        <div
          className={
            'p-5 rounded-2xl border shadow-lg flex flex-wrap items-center justify-between gap-4 ' +
            (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
          }
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-600/15 text-blue-500 border border-blue-500/30">
              <WrenchIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Toolbar Manager</h1>
              <p className={'text-xs mt-0.5 ' + (isDark ? 'text-slate-400' : 'text-slate-600')}>
                Create, organize, show or hide IDE toolbars across multiple rows, and customize any Lucide icon or colour. Changes save live and export with Builder Preferences.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetAllToolbars}
              className={
                'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ' +
                (isDark
                  ? 'bg-slate-950 border-red-500/40 text-red-400 hover:bg-red-950/40'
                  : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100')
              }
            >
              <RotateCcwIcon className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Live Multi-Row Toolbar Preview Strip */}
        <div
          className={
            'p-4 rounded-2xl border shadow-sm space-y-3 ' +
            (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-blue-500">Live Toolbar Preview</span>
              <span className={'text-[11px] font-mono ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                {previewRows.length} active {previewRows.length === 1 ? 'row' : 'rows'} ·{' '}
                {(config.toolbars || []).filter((t) => t.visible).length} of {(config.toolbars || []).length} toolbars visible
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={config.showGearButton !== false}
                onChange={(e) => handleToggleGearButton(e.target.checked)}
                className="rounded border-slate-500 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                Show gear shortcut on toolbar strip
              </span>
            </label>
          </div>

          <div
            className={
              'rounded-xl border overflow-hidden ' +
              (isDark ? 'bg-[#2a2a2c] border-slate-700' : 'bg-[#f8f9fa] border-slate-300')
            }
          >
            {previewRows.length === 0 ? (
              <div className={'px-4 py-3 text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                No visible toolbars have items yet. Enable a toolbar or add actions below to display the toolbar strip below the IDE menubar.
              </div>
            ) : (
              previewRows.map(([rowIdx, rowToolbars], pos) => (
                <div
                  key={'preview-row-' + rowIdx}
                  className={
                    'flex items-center justify-between px-2.5 py-1.5 gap-2 overflow-x-auto ' +
                    (pos > 0 ? (isDark ? 'border-t border-[#3a3a3f]' : 'border-t border-slate-300') : '')
                  }
                >
                  <div className="flex items-center flex-wrap gap-y-1">
                    <span
                      className={
                        'text-[10px] font-mono px-1.5 py-0.5 rounded mr-2 ' +
                        (isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600')
                      }
                    >
                      Row {rowIdx + 1}
                    </span>
                    {rowToolbars.map((tb, tbIdx) => (
                      <React.Fragment key={'prev-tb-' + tb.id}>
                        {tbIdx > 0 && (
                          <div
                            className={'w-px h-4 mx-2 ' + (isDark ? 'bg-[#4d4d52]' : 'bg-slate-300')}
                          />
                        )}
                        <div
                          onClick={() => setSelectedToolbarId(tb.id)}
                          title={'Click to edit ' + tb.name}
                          className={
                            'flex items-center gap-0.5 px-1 py-0.5 rounded cursor-pointer transition ' +
                            (selectedToolbar?.id === tb.id
                              ? isDark
                                ? 'ring-1 ring-blue-500/70 bg-blue-950/30'
                                : 'ring-1 ring-blue-500/70 bg-blue-50'
                              : '')
                          }
                        >
                          {tb.items.map((item) => {
                            if (item.type === 'separator') {
                              return (
                                <div
                                  key={'prev-' + item.id}
                                  className={'w-px h-3.5 mx-1 ' + (isDark ? 'bg-[#45454a]' : 'bg-slate-300')}
                                />
                              );
                            }
                            const def = catalogueById[item.actionId];
                            if (!def) return null;
                            const iconName = item.icon || def.defaultIcon;
                            const colorKey = item.color || def.defaultColor || 'default';
                            return (
                              <span
                                key={'prev-' + item.id}
                                title={item.tooltip || def.label}
                                className="p-1 rounded inline-flex items-center justify-center"
                              >
                                {renderStyledIcon(iconName, colorKey, def.id, 'w-3.5 h-3.5')}
                              </span>
                            );
                          })}
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                  {pos === 0 && config.showGearButton !== false && (
                    <span className={isDark ? 'text-slate-400 pr-1' : 'text-slate-500 pr-1'}>
                      <LucideIcons.Settings2 className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Main Two-Column Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Toolbars List */}
          <div
            className={
              'lg:col-span-4 p-4 rounded-2xl border shadow-sm space-y-3 self-start ' +
              (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
            }
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-700/20">
              <h2 className="text-sm font-bold">Toolbars</h2>
              <button
                type="button"
                onClick={handleAddToolbar}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shadow-xs"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add Toolbar</span>
              </button>
            </div>

            {(config.toolbars || []).length === 0 ? (
              <div className={'p-4 rounded-xl text-xs text-center ' + (isDark ? 'bg-slate-950 text-slate-400' : 'bg-slate-100 text-slate-600')}>
                No toolbars configured. Click Add Toolbar above to create your first toolbar.
              </div>
            ) : (
              <div className="space-y-2">
                {(config.toolbars || []).map((tb, idx) => {
                  const isSelected = selectedToolbar?.id === tb.id;
                  return (
                    <div
                      key={tb.id}
                      onClick={() => {
                        setSelectedToolbarId(tb.id);
                        setEditingItemId(null);
                      }}
                      className={
                        'p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ' +
                        (isSelected
                          ? isDark
                            ? 'bg-blue-950/35 border-blue-500/60'
                            : 'bg-blue-50 border-blue-400'
                          : isDark
                          ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                      }
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleToolbarVisible(tb.id);
                          }}
                          title={tb.visible ? 'Hide toolbar' : 'Show toolbar'}
                          className={
                            'p-1.5 rounded-lg transition cursor-pointer flex-shrink-0 ' +
                            (tb.visible
                              ? 'bg-emerald-600/15 text-emerald-500 hover:bg-emerald-600/25'
                              : isDark
                              ? 'bg-slate-800 text-slate-500 hover:text-slate-300'
                              : 'bg-slate-200 text-slate-500 hover:text-slate-700')
                          }
                        >
                          {tb.visible ? (
                            <EyeIcon className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOffIcon className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className={'text-xs font-bold truncate ' + (!tb.visible ? 'opacity-60' : '')}>
                            {tb.name}
                          </div>
                          <div className={'text-[11px] font-mono ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                            Row {(tb.row || 0) + 1} · {tb.items.length} {tb.items.length === 1 ? 'item' : 'items'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveToolbar(tb.id, -1);
                          }}
                          title="Move toolbar earlier"
                          className={
                            'p-1 rounded transition ' +
                            (idx === 0
                              ? 'opacity-30 cursor-not-allowed'
                              : isDark
                              ? 'hover:bg-slate-800 text-slate-300 cursor-pointer'
                              : 'hover:bg-slate-200 text-slate-700 cursor-pointer')
                          }
                        >
                          <ArrowUpIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === config.toolbars.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveToolbar(tb.id, 1);
                          }}
                          title="Move toolbar later"
                          className={
                            'p-1 rounded transition ' +
                            (idx === config.toolbars.length - 1
                              ? 'opacity-30 cursor-not-allowed'
                              : isDark
                              ? 'hover:bg-slate-800 text-slate-300 cursor-pointer'
                              : 'hover:bg-slate-200 text-slate-700 cursor-pointer')
                          }
                        >
                          <ArrowDownIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteToolbar(tb);
                          }}
                          title="Delete toolbar"
                          className={
                            'p-1 rounded transition cursor-pointer ' +
                            (isDark
                              ? 'text-rose-400 hover:bg-rose-950/50'
                              : 'text-red-600 hover:bg-red-100')
                          }
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Selected Toolbar Details, Items, & Action Picker */}
          <div className="lg:col-span-8 space-y-5">
            {!selectedToolbar ? (
              <div
                className={
                  'p-8 rounded-2xl border text-center text-xs ' +
                  (isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-600')
                }
              >
                Select a toolbar on the left or click Add Toolbar to begin customizing your IDE toolbar strip.
              </div>
            ) : (
              <>
                {/* Toolbar Settings & Ordered Items Card */}
                <div
                  className={
                    'p-5 rounded-2xl border shadow-sm space-y-4 ' +
                    (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
                  }
                >
                  {/* Toolbar Properties Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-4 border-b border-slate-700/20">
                    <div className="sm:col-span-6 space-y-1">
                      <label className={'text-xs font-semibold block ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                        Toolbar Name
                      </label>
                      <input
                        type="text"
                        value={selectedToolbar.name}
                        onChange={(e) =>
                          updateToolbar(selectedToolbar.id, (tb) => ({
                            ...tb,
                            name: e.target.value,
                          }))
                        }
                        className={
                          'w-full px-3 py-1.5 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-blue-500/40 ' +
                          (isDark
                            ? 'bg-slate-950 border-slate-700 text-white'
                            : 'bg-slate-50 border-slate-300 text-slate-900')
                        }
                      />
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label className={'text-xs font-semibold block ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                        Assigned Row
                      </label>
                      <select
                        value={selectedToolbar.row || 0}
                        onChange={(e) =>
                          updateToolbar(selectedToolbar.id, (tb) => ({
                            ...tb,
                            row: Math.max(0, parseInt(e.target.value, 10) || 0),
                          }))
                        }
                        className={
                          'w-full px-3 py-1.5 rounded-xl border text-xs outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/40 ' +
                          (isDark
                            ? 'bg-slate-950 border-slate-700 text-white'
                            : 'bg-slate-50 border-slate-300 text-slate-900')
                        }
                      >
                        {Array.from({ length: Math.max(4, maxRowIndex + 2) }, (_, idx) => (
                          <option key={'row-opt-' + idx} value={idx}>
                            Row {idx + 1}{idx === maxRowIndex + 1 ? ' (New row)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label className={'text-xs font-semibold block ' + (isDark ? 'text-slate-300' : 'text-slate-700')}>
                        Visibility
                      </label>
                      <button
                        type="button"
                        onClick={() => handleToggleToolbarVisible(selectedToolbar.id)}
                        className={
                          'w-full px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ' +
                          (selectedToolbar.visible
                            ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-600 text-white'
                            : isDark
                            ? 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                            : 'bg-slate-100 border-slate-300 text-slate-600 hover:text-slate-900')
                        }
                      >
                        {selectedToolbar.visible ? (
                          <>
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>Shown</span>
                          </>
                        ) : (
                          <>
                            <EyeOffIcon className="w-3.5 h-3.5" />
                            <span>Hidden</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Items Header & Separator Control */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold">
                        Toolbar Items ({selectedToolbar.items.length})
                      </h3>
                      <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Reorder icons, insert separators, or click Customize on any item to pick a Lucide icon and colour.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddSeparator}
                        className={
                          'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ' +
                          (isDark
                            ? 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200')
                        }
                      >
                        <MinusIcon className="w-3.5 h-3.5 rotate-90" />
                        <span>Add Separator</span>
                      </button>
                    </div>
                  </div>

                  {/* Ordered Toolbar Items List */}
                  {selectedToolbar.items.length === 0 ? (
                    <div
                      className={
                        'p-6 rounded-xl border border-dashed text-center text-xs ' +
                        (isDark ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-500')
                      }
                    >
                      This toolbar has no items yet. Choose commands from the Main Menu Action catalogue below to populate it.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedToolbar.items.map((item, idx) => {
                        if (item.type === 'separator') {
                          return (
                            <div
                              key={item.id}
                              className={
                                'px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ' +
                                (isDark
                                  ? 'bg-slate-950/40 border-slate-800 text-slate-400'
                                  : 'bg-slate-50 border-slate-200 text-slate-600')
                              }
                            >
                              <div className="flex items-center gap-2.5 text-xs">
                                <span
                                  className={
                                    'w-7 h-7 rounded-lg flex items-center justify-center border ' +
                                    (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
                                  }
                                >
                                  <span className={'w-px h-4 ' + (isDark ? 'bg-slate-500' : 'bg-slate-400')} />
                                </span>
                                <span className="font-medium">Vertical Separator</span>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveItem(item.id, -1)}
                                  title="Move up"
                                  className={
                                    'p-1.5 rounded-lg transition ' +
                                    (idx === 0
                                      ? 'opacity-30 cursor-not-allowed'
                                      : isDark
                                      ? 'hover:bg-slate-800 text-slate-300 cursor-pointer'
                                      : 'hover:bg-slate-200 text-slate-700 cursor-pointer')
                                  }
                                >
                                  <ArrowUpIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === selectedToolbar.items.length - 1}
                                  onClick={() => handleMoveItem(item.id, 1)}
                                  title="Move down"
                                  className={
                                    'p-1.5 rounded-lg transition ' +
                                    (idx === selectedToolbar.items.length - 1
                                      ? 'opacity-30 cursor-not-allowed'
                                      : isDark
                                      ? 'hover:bg-slate-800 text-slate-300 cursor-pointer'
                                      : 'hover:bg-slate-200 text-slate-700 cursor-pointer')
                                  }
                                >
                                  <ArrowDownIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  title="Remove separator"
                                  className={
                                    'p-1.5 rounded-lg transition cursor-pointer ' +
                                    (isDark
                                      ? 'text-rose-400 hover:bg-rose-950/50'
                                      : 'text-red-600 hover:bg-red-100')
                                  }
                                >
                                  <TrashIcon className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        }

                        const def = catalogueById[item.actionId];
                        if (!def) return null;
                        const activeIconName = item.icon || def.defaultIcon;
                        const activeColorKey = item.color || def.defaultColor || 'default';
                        const isEditing = editingItemId === item.id;
                        const currentHexForPicker = isHexColor(activeColorKey)
                          ? activeColorKey
                          : colorPresetMap[activeColorKey]?.swatchHex || '#3b82f6';

                        return (
                          <div
                            key={item.id}
                            className={
                              'rounded-xl border transition ' +
                              (isEditing
                                ? isDark
                                  ? 'bg-slate-950/90 border-blue-500/60'
                                  : 'bg-blue-50/40 border-blue-400'
                                : isDark
                                ? 'bg-slate-950/50 border-slate-800'
                                : 'bg-slate-50 border-slate-200')
                            }
                          >
                            <div className="px-3 py-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={
                                    'w-8 h-8 rounded-lg flex items-center justify-center border flex-shrink-0 ' +
                                    (isDark ? 'bg-[#2a2a2c] border-slate-700' : 'bg-white border-slate-300')
                                  }
                                >
                                  {renderStyledIcon(activeIconName, activeColorKey, def.id, 'w-4 h-4')}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold truncate">
                                    {item.tooltip || def.label}
                                  </div>
                                  <div
                                    className={
                                      'text-[11px] truncate ' +
                                      (isDark ? 'text-slate-400' : 'text-slate-500')
                                    }
                                  >
                                    {def.menuPath} · Icon: <span className="font-mono">{activeIconName}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditing) {
                                      setEditingItemId(null);
                                    } else {
                                      setEditingItemId(item.id);
                                      setIconSearch('');
                                      setCustomIconInput(item.icon || '');
                                    }
                                  }}
                                  className={
                                    'px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ' +
                                    (isEditing
                                      ? 'bg-blue-600 text-white'
                                      : isDark
                                      ? 'bg-slate-800 hover:bg-slate-700 text-sky-300'
                                      : 'bg-blue-100 hover:bg-blue-200 text-blue-700')
                                  }
                                >
                                  <PaletteIcon className="w-3 h-3" />
                                  <span>{isEditing ? 'Done' : 'Customize'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveItem(item.id, -1)}
                                  title="Move up"
                                  className={
                                    'p-1.5 rounded-lg transition ' +
                                    (idx === 0
                                      ? 'opacity-30 cursor-not-allowed'
                                      : isDark
                                      ? 'hover:bg-slate-800 text-slate-300 cursor-pointer'
                                      : 'hover:bg-slate-200 text-slate-700 cursor-pointer')
                                  }
                                >
                                  <ArrowUpIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === selectedToolbar.items.length - 1}
                                  onClick={() => handleMoveItem(item.id, 1)}
                                  title="Move down"
                                  className={
                                    'p-1.5 rounded-lg transition ' +
                                    (idx === selectedToolbar.items.length - 1
                                      ? 'opacity-30 cursor-not-allowed'
                                      : isDark
                                      ? 'hover:bg-slate-800 text-slate-300 cursor-pointer'
                                      : 'hover:bg-slate-200 text-slate-700 cursor-pointer')
                                  }
                                >
                                  <ArrowDownIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  title="Remove item"
                                  className={
                                    'p-1.5 rounded-lg transition cursor-pointer ' +
                                    (isDark
                                      ? 'text-rose-400 hover:bg-rose-950/50'
                                      : 'text-red-600 hover:bg-red-100')
                                  }
                                >
                                  <TrashIcon className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Inline Icon, Colour & Tooltip Customization Panel */}
                            {isEditing && (
                              <div
                                className={
                                  'px-3.5 pb-3.5 pt-3 border-t space-y-4 ' +
                                  (isDark ? 'border-slate-800' : 'border-slate-200')
                                }
                              >
                                {/* Colour Swatches + Custom Hex Picker */}
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold">Icon Colour</label>
                                    {item.color && (
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateItem(item.id, { color: '' })}
                                        className="text-[11px] text-blue-500 hover:underline cursor-pointer"
                                      >
                                        Reset to Default ({def.defaultColor})
                                      </button>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {colorPresets.map((preset) => {
                                      const isPicked = activeColorKey === preset.id;
                                      return (
                                        <button
                                          key={preset.id}
                                          type="button"
                                          onClick={() => handleUpdateItem(item.id, { color: preset.id })}
                                          className={
                                            'px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition cursor-pointer ' +
                                            (isPicked
                                              ? 'border-blue-500 bg-blue-600/15 text-blue-400 font-semibold'
                                              : isDark
                                              ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400')
                                          }
                                        >
                                          <span
                                            className="w-3 h-3 rounded-full border border-black/20 flex-shrink-0"
                                            style={{ backgroundColor: preset.swatchHex }}
                                          />
                                          <span>{preset.label}</span>
                                        </button>
                                      );
                                    })}

                                    {/* Custom Hex Colour Picker */}
                                    <label
                                      className={
                                        'px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ' +
                                        (isHexColor(activeColorKey)
                                          ? 'border-blue-500 bg-blue-600/15 text-blue-400 font-semibold'
                                          : isDark
                                          ? 'border-slate-700 bg-slate-900 text-slate-300'
                                          : 'border-slate-300 bg-white text-slate-700')
                                      }
                                    >
                                      <input
                                        type="color"
                                        value={currentHexForPicker}
                                        onChange={(e) =>
                                          handleUpdateItem(item.id, { color: e.target.value })
                                        }
                                        className="w-4 h-4 rounded border-0 bg-transparent cursor-pointer p-0"
                                      />
                                      <span className="font-mono">
                                        {isHexColor(activeColorKey) ? activeColorKey : 'Custom hex'}
                                      </span>
                                    </label>
                                  </div>
                                </div>

                                {/* Searchable Lucide Icon Picker */}
                                <div className="space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="text-xs font-semibold">
                                      Lucide Icon <span className="font-mono font-normal opacity-75">({activeIconName})</span>
                                    </label>
                                    {item.icon && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateItem(item.id, { icon: '' });
                                          setCustomIconInput('');
                                        }}
                                        className="text-[11px] text-blue-500 hover:underline cursor-pointer"
                                      >
                                        Reset to Default ({def.defaultIcon})
                                      </button>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="relative">
                                      <SearchIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                      <input
                                        type="text"
                                        value={iconSearch}
                                        onChange={(e) => setIconSearch(e.target.value)}
                                        placeholder="Search any Lucide icon (e.g. rocket, database)..."
                                        className={
                                          'w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none focus:ring-2 focus:ring-blue-500/40 ' +
                                          (isDark
                                            ? 'bg-slate-900 border-slate-700 text-white'
                                            : 'bg-white border-slate-300 text-slate-900')
                                        }
                                      />
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={customIconInput}
                                        onChange={(e) => setCustomIconInput(e.target.value)}
                                        placeholder="Or type exact Lucide name (e.g. Rocket)"
                                        className={
                                          'flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500/40 ' +
                                          (isDark
                                            ? 'bg-slate-900 border-slate-700 text-white'
                                            : 'bg-white border-slate-300 text-slate-900')
                                        }
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const trimmed = customIconInput.trim();
                                          if (!trimmed) {
                                            handleUpdateItem(item.id, { icon: '' });
                                            return;
                                          }
                                          if (!isValidLucideIconName(trimmed)) {
                                            gaw.toast?.warning?.(
                                              'Icon "' + trimmed + '" was not found in lucide-react (icon names are PascalCase, e.g. Rocket).'
                                            );
                                            return;
                                          }
                                          handleUpdateItem(item.id, { icon: trimmed });
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                                      >
                                        Apply
                                      </button>
                                    </div>
                                  </div>

                                  <div
                                    className={
                                      'grid grid-cols-8 sm:grid-cols-12 gap-1 max-h-40 overflow-y-auto p-2 rounded-xl border ' +
                                      (isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200')
                                    }
                                  >
                                    {filteredIcons.map((iconName) => {
                                      const isPicked = activeIconName === iconName;
                                      return (
                                        <button
                                          key={iconName}
                                          type="button"
                                          title={iconName}
                                          onClick={() => {
                                            handleUpdateItem(item.id, { icon: iconName });
                                            setCustomIconInput(iconName);
                                          }}
                                          className={
                                            'p-2 rounded-lg flex items-center justify-center transition cursor-pointer ' +
                                            (isPicked
                                              ? 'bg-blue-600 text-white shadow-xs'
                                              : isDark
                                              ? 'hover:bg-slate-800 text-slate-300'
                                              : 'hover:bg-slate-100 text-slate-700')
                                          }
                                        >
                                          {isPicked ? (
                                            (() => {
                                              const C = getLucideIconComponent(iconName, def.id, isDark);
                                              return <C className="w-4 h-4" />;
                                            })()
                                          ) : (
                                            renderStyledIcon(iconName, activeColorKey, def.id, 'w-4 h-4')
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Optional Custom Tooltip Override */}
                                <div className="space-y-1">
                                  <label className="text-xs font-semibold block">
                                    Custom Tooltip Label (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={item.tooltip || ''}
                                    onChange={(e) =>
                                      handleUpdateItem(item.id, { tooltip: e.target.value })
                                    }
                                    placeholder={'Default: ' + def.label}
                                    className={
                                      'w-full px-3 py-1.5 rounded-lg border text-xs outline-none focus:ring-2 focus:ring-blue-500/40 ' +
                                      (isDark
                                        ? 'bg-slate-900 border-slate-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-900')
                                    }
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Searchable Main Menu Action Catalogue (always visible below the selected toolbar) */}
                <div
                  className={
                    'p-5 rounded-2xl border shadow-sm space-y-3 ' +
                    (isDark ? 'bg-slate-900 border-blue-500/40' : 'bg-white border-blue-300')
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-blue-500">
                        Add Main Menu Action to {selectedToolbar.name}
                      </h3>
                      <p className={'text-[11px] ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                        Every command in the Gawkyy IDE main menu is available here ({catalogue.length} total actions).
                      </p>
                    </div>
                  </div>

                    {/* Search & Category Filter */}
                    <div className="space-y-2.5">
                      <div className="relative">
                        <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={actionSearch}
                          onChange={(e) => setActionSearch(e.target.value)}
                          placeholder="Search menu commands (e.g. save, run, preview, format, shortcuts)..."
                          className={
                            'w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-blue-500/40 ' +
                            (isDark
                              ? 'bg-slate-950 border-slate-700 text-white'
                              : 'bg-slate-50 border-slate-300 text-slate-900')
                          }
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {ACTION_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setActionCategory(cat)}
                            className={
                              'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ' +
                              (actionCategory === cat
                                ? 'bg-blue-600 text-white'
                                : isDark
                                ? 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200')
                            }
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Catalogue Results */}
                    <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
                      {filteredCatalogue.length === 0 ? (
                        <div className={'p-4 text-center text-xs ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                          No menu actions match your search.
                        </div>
                      ) : (
                        filteredCatalogue.map((act) => {
                          const alreadyAdded = presentActionIds.has(act.id);
                          return (
                            <div
                              key={act.id}
                              className={
                                'px-3 py-2 rounded-xl border flex items-center justify-between gap-3 ' +
                                (isDark
                                  ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                              }
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={
                                    'w-7 h-7 rounded-lg flex items-center justify-center border flex-shrink-0 ' +
                                    (isDark ? 'bg-[#2a2a2c] border-slate-700' : 'bg-white border-slate-300')
                                  }
                                >
                                  {renderStyledIcon(act.defaultIcon, act.defaultColor, act.id, 'w-3.5 h-3.5')}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold truncate">{act.label}</span>
                                    {alreadyAdded && (
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-500 border border-emerald-500/30 font-medium flex items-center gap-0.5 flex-shrink-0">
                                        <CheckIcon className="w-2.5 h-2.5" />
                                        <span>In toolbar</span>
                                      </span>
                                    )}
                                  </div>
                                  <div className={'text-[11px] truncate ' + (isDark ? 'text-slate-400' : 'text-slate-500')}>
                                    {act.menuPath} — {act.description}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleAddActionItem(act)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer flex-shrink-0"
                              >
                                <PlusIcon className="w-3 h-3" />
                                <span>Add</span>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
`;





