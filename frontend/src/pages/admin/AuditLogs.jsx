import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FaHistory,
  FaSyncAlt,
  FaUserShield,
  FaPlusCircle,
  FaEdit,
  FaTrashAlt
} from 'react-icons/fa';

import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingState from '../../components/common/LoadingState';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatCard from '../../components/dashboard/StatCard';
import API from '../../services/api';

const ENTITY_FILTERS = [
  { key: 'ALL', label: 'All Events' },
  { key: 'PRODUCT', label: 'Products' },
  { key: 'ORDER', label: 'Orders' }
];

function getActionBadge(action) {
  switch (action) {
    case 'CREATE':
      return {
        label: 'CREATE',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <FaPlusCircle className="text-[10px]" />
      };
    case 'UPDATE':
      return {
        label: 'UPDATE',
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
        icon: <FaEdit className="text-[10px]" />
      };
    case 'DELETE':
      return {
        label: 'DELETE',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: <FaTrashAlt className="text-[10px]" />
      };
    default:
      return {
        label: action || 'EVENT',
        classes: 'bg-slate-100 text-slate-700 border-slate-200',
        icon: <FaHistory className="text-[10px]" />
      };
  }
}

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');

  const fetchAuditLogs = useCallback(async () => {
    try {
      const res = await API.get('/audit-logs?limit=150');
      setLogs(res.data?.data || []);
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
      toast.error('Failed to load compliance audit trail');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await fetchAuditLogs();
    };
    void load();
  }, [fetchAuditLogs]);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesEntity =
        entityFilter === 'ALL' || log.entity === entityFilter;
      const matchesQuery =
        !query ||
        log.description?.toLowerCase().includes(query) ||
        log.user?.name?.toLowerCase().includes(query) ||
        log.user?.email?.toLowerCase().includes(query) ||
        log.action?.toLowerCase().includes(query);
      return matchesEntity && matchesQuery;
    });
  }, [logs, search, entityFilter]);

  const createCount = logs.filter((l) => l.action === 'CREATE').length;
  const orderEvents = logs.filter((l) => l.entity === 'ORDER').length;

  return (
    <DashboardLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <p className="text-sm text-slate-500">
          Immutable administrative audit trail recording product updates and supplier procurement events.
        </p>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            fetchAuditLogs();
          }}
          className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer shrink-0"
        >
          <FaSyncAlt className="text-xs" />
          Refresh Trail
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Recorded Events"
          value={logs.length}
          icon={<FaHistory />}
        />
        <StatCard
          title="Creation Events"
          value={createCount}
          icon={<FaPlusCircle />}
        />
        <StatCard
          title="Order Audit Events"
          value={orderEvents}
          icon={<FaUserShield />}
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by actor, email, action, or description..."
        filters={ENTITY_FILTERS}
        activeFilter={entityFilter}
        onFilterChange={setEntityFilter}
        resultCount={filteredLogs.length}
      />

      {loading ? (
        <LoadingState label="Loading security audit trail" />
      ) : filteredLogs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center text-2xl">
            <FaHistory />
          </div>
          <h3 className="font-display text-lg font-bold text-slate-800 mb-1">
            No matching audit events
          </h3>
          <p className="text-sm text-slate-500">
            Create or modify products and orders to generate traceable compliance events.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[760px] w-full text-left border-collapse">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr>
                  <th className="py-3.5 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Timestamp
                  </th>
                  <th className="py-3.5 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Actor
                  </th>
                  <th className="py-3.5 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                  <th className="py-3.5 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Entity
                  </th>
                  <th className="py-3.5 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => {
                  const badge = getActionBadge(log.action);
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 text-xs text-slate-500 whitespace-nowrap font-mono">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="text-sm font-semibold text-slate-900">
                          {log.user?.name || `User #${log.userId}`}
                        </p>
                        <p className="text-xs text-slate-500">
                          {log.user?.role || 'SYSTEM'} · {log.user?.email || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${badge.classes}`}
                        >
                          {badge.icon}
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs font-semibold text-slate-700">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                          {log.entity} #{log.entityId}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-sm text-slate-700">
                        {log.description || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
