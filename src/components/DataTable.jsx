import React, { useState, useMemo } from "react";

export const DataTable = ({
  columns = [],
  data = [],
  keyField = "id",
  searchPlaceholder = "Search records...",
  searchFields = [],
  filterSlot = null,
  actionsSlot = null,
  emptyMessage = "No records found.",
  emptyIcon = "inbox",
  pageSize = 10,
  loading = false,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState(null);
  const [sortAsc, setSortAsc] = useState(true);

  // Search filter
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return data;
    const q = searchQuery.toLowerCase().trim();

    return data.filter((item) => {
      if (searchFields.length > 0) {
        return searchFields.some((field) => {
          const val = item[field];
          return val !== undefined && val !== null && String(val).toLowerCase().includes(q);
        });
      }
      return Object.values(item).some((val) => {
        return val !== undefined && val !== null && String(val).toLowerCase().includes(q);
      });
    });
  }, [data, searchQuery, searchFields]);

  // Sorting
  const sortedData = useMemo(() => {
    if (!sortField) return filteredData;

    return [...filteredData].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === "number" && typeof valB === "number") {
        return sortAsc ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortAsc ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [filteredData, sortField, sortAsc]);

  // Pagination
  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="rounded-xl bg-white border border-[#E1E6E0] shadow-subtle overflow-hidden flex flex-col">
      {/* Top Filter & Search Bar */}
      <div className="p-3.5 border-b border-[#E1E6E0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#FAF8F5]">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#929A93] text-[18px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={searchPlaceholder}
              className="w-full bg-white border border-[#E1E6E0] rounded-lg pl-9 pr-7 py-1.5 text-xs font-medium text-[#202820] placeholder:text-[#929A93] outline-none focus:border-[#245B43] focus:ring-1 focus:ring-[#245B43]/20 transition-all shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#929A93] hover:text-[#202820]"
              >
                <span className="material-symbols-outlined text-[15px]">cancel</span>
              </button>
            )}
          </div>
          {filterSlot}
        </div>

        {actionsSlot && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {actionsSlot}
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto min-h-[280px]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E1E6E0] bg-[#F1F3F0] text-[#657067] uppercase tracking-wider font-bold text-[10px]">
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  onClick={() => col.sortable && handleSort(col.field || col.id)}
                  className={`py-2.5 px-4 ${col.sortable ? "cursor-pointer select-none hover:text-[#202820]" : ""} ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"} ${col.className || ""}`}
                >
                  <div className={`flex items-center gap-1 ${col.align === "right" ? "justify-end" : col.align === "center" ? "justify-center" : "justify-start"}`}>
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span className="material-symbols-outlined text-[13px]">
                        {sortField === (col.field || col.id)
                          ? sortAsc
                            ? "arrow_upward"
                            : "arrow_downward"
                          : "unfold_more"}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F0] font-medium text-[#202820]">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="py-16 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#245B43] border-t-transparent" />
                    <span className="text-xs text-[#657067]">Loading records...</span>
                  </div>
                </td>
              </tr>
            ) : paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-16 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-[#929A93]">
                    <span className="material-symbols-outlined text-3xl text-[#CDD4CB]">
                      {emptyIcon}
                    </span>
                    <span className="text-xs font-semibold text-[#657067]">{emptyMessage}</span>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIdx) => (
                <tr
                  key={row[keyField] || rowIdx}
                  className="hover:bg-[#F7F8F6] transition-colors"
                >
                  {columns.map((col, colIdx) => (
                    <td
                      key={colIdx}
                      className={`py-3 px-4 ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"} ${col.className || ""}`}
                    >
                      {col.render ? col.render(row, rowIdx) : row[col.field]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!loading && sortedData.length > 0 && (
        <div className="p-3 border-t border-[#E1E6E0] bg-[#FAF8F5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#657067]">
          <div>
            Showing <strong className="text-[#202820]">{(currentPage - 1) * pageSize + 1}</strong> to{" "}
            <strong className="text-[#202820]">
              {Math.min(currentPage * pageSize, sortedData.length)}
            </strong>{" "}
            of <strong className="text-[#202820]">{sortedData.length}</strong> records
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded-md border border-[#E1E6E0] bg-white hover:bg-[#F1F3F0] text-[#202820] disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
            >
              <span className="material-symbols-outlined text-[15px]">chevron_left</span>
            </button>

            <span className="px-2.5 py-0.5 font-bold text-[#202820] bg-white border border-[#E1E6E0] rounded-md shadow-2xs">
              {currentPage} / {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded-md border border-[#E1E6E0] bg-white hover:bg-[#F1F3F0] text-[#202820] disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
            >
              <span className="material-symbols-outlined text-[15px]">chevron_right</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTable;
