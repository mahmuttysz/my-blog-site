import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X, RotateCcw } from 'lucide-react';

const MONTH_NAMES_TR = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

const DAY_NAMES_TR = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'];

export default function DatePicker({
    value = '',
    onChange,
    placeholder = 'Tarih seçin...',
    required = false,
    className = '',
    disabled = false,
    id,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef(null);

    // Parse initial date or default to today
    const parseInitialDate = () => {
        if (!value) return new Date();
        const parts = value.split('-');
        if (parts.length === 3) {
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const day = parseInt(parts[2], 10);
            if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
                return new Date(year, month, day);
            }
        }
        const parsed = new Date(value);
        return isNaN(parsed.getTime()) ? new Date() : parsed;
    };

    const [currentMonth, setCurrentMonth] = useState(parseInitialDate);

    // Sync currentMonth when value changes externally
    useEffect(() => {
        if (value) {
            setCurrentMonth(parseInitialDate());
        }
    }, [value]);

    // Close when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    // Format display string
    const formatDisplay = (val) => {
        if (!val) return '';
        const parts = val.split('-');
        if (parts.length === 3) {
            const y = parts[0];
            const m = parts[1];
            const d = parts[2];
            return `${d}.${m}.${y}`;
        }
        return val;
    };

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const prevMonth = (e) => {
        e.stopPropagation();
        setCurrentMonth(new Date(year, month - 1, 1));
    };

    const nextMonth = (e) => {
        e.stopPropagation();
        setCurrentMonth(new Date(year, month + 1, 1));
    };

    const handleSelectDay = (selectedDay) => {
        const y = currentMonth.getFullYear();
        const m = String(currentMonth.getMonth() + 1).padStart(2, '0');
        const d = String(selectedDay).padStart(2, '0');
        const formatted = `${y}-${m}-${d}`;
        if (onChange) {
            onChange(formatted);
        }
        setIsOpen(false);
    };

    const handleToday = (e) => {
        e.stopPropagation();
        const today = new Date();
        const y = today.getFullYear();
        const m = String(today.getMonth() + 1).padStart(2, '0');
        const d = String(today.getDate()).padStart(2, '0');
        const formatted = `${y}-${m}-${d}`;
        setCurrentMonth(today);
        if (onChange) {
            onChange(formatted);
        }
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        if (onChange) {
            onChange('');
        }
    };

    // Calculate calendar grid days
    const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    // Check if a day is currently selected
    const isSelected = (dayNum) => {
        if (!value) return false;
        const parts = value.split('-');
        if (parts.length === 3) {
            const vy = parseInt(parts[0], 10);
            const vm = parseInt(parts[1], 10) - 1;
            const vd = parseInt(parts[2], 10);
            return vy === year && vm === month && vd === dayNum;
        }
        return false;
    };

    // Check if a day is today
    const isToday = (dayNum) => {
        const today = new Date();
        return (
            today.getFullYear() === year &&
            today.getMonth() === month &&
            today.getDate() === dayNum
        );
    };

    // Year selection range: 2015 to current year + 10
    const currentYearNum = new Date().getFullYear();
    const years = [];
    for (let y = currentYearNum - 12; y <= currentYearNum + 10; y++) {
        years.push(y);
    }

    return (
        <div className={`relative ${className}`} ref={containerRef}>
            {/* Input Trigger */}
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border bg-site-bg text-sm transition-all cursor-pointer select-none ${
                    isOpen
                        ? 'border-site-accent shadow-lg shadow-site-accent/10'
                        : 'border-site-border hover:border-slate-600'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                id={id}
            >
                <div className="flex items-center gap-2.5 overflow-hidden">
                    <Calendar className={`w-4 h-4 shrink-0 ${value ? 'text-site-accent' : 'text-slate-400'}`} />
                    <span className={value ? 'text-slate-100 font-medium' : 'text-slate-500'}>
                        {value ? formatDisplay(value) : placeholder}
                    </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {value && !disabled && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                            title="Temizle"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Hidden native input for form requirements if necessary */}
            {required && (
                <input
                    type="text"
                    required={required}
                    value={value}
                    readOnly
                    className="sr-only"
                    tabIndex={-1}
                />
            )}

            {/* Custom Dark Theme Popover */}
            {isOpen && (
                <div className="absolute z-50 mt-2 left-0 sm:left-auto w-72 p-3.5 rounded-2xl border border-slate-700/80 bg-slate-900/95 backdrop-blur-xl shadow-2xl text-slate-200 animate-in fade-in zoom-in-95 duration-150">
                    {/* Header: Month / Year / Navigators */}
                    <div className="flex items-center justify-between gap-1 mb-3 pb-2.5 border-b border-slate-800">
                        <button
                            type="button"
                            onClick={prevMonth}
                            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                            title="Önceki Ay"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {/* Month Select */}
                            <select
                                value={month}
                                onChange={(e) => {
                                    e.stopPropagation();
                                    setCurrentMonth(new Date(year, parseInt(e.target.value, 10), 1));
                                }}
                                className="bg-slate-800 border border-slate-700 rounded-md px-2 py-1 text-xs text-white outline-none cursor-pointer hover:border-site-accent"
                            >
                                {MONTH_NAMES_TR.map((mName, idx) => (
                                    <option key={idx} value={idx}>
                                        {mName}
                                    </option>
                                ))}
                            </select>

                            {/* Year Select */}
                            <select
                                value={year}
                                onChange={(e) => {
                                    e.stopPropagation();
                                    setCurrentMonth(new Date(parseInt(e.target.value, 10), month, 1));
                                }}
                                className="bg-slate-800 border border-slate-700 rounded-md px-2 py-1 text-xs text-white outline-none cursor-pointer hover:border-site-accent"
                            >
                                {years.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={nextMonth}
                            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                            title="Sonraki Ay"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Weekday Labels */}
                    <div className="grid grid-cols-7 gap-1 text-center mb-1">
                        {DAY_NAMES_TR.map((day, idx) => (
                            <span key={idx} className="text-[11px] font-semibold text-slate-400 py-1">
                                {day}
                            </span>
                        ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                        {/* Prev Month Days */}
                        {Array.from({ length: firstDayIndex }).map((_, i) => {
                            const prevDay = daysInPrevMonth - firstDayIndex + i + 1;
                            return (
                                <div
                                    key={`prev-${i}`}
                                    className="h-8 flex items-center justify-center text-xs text-slate-600 cursor-not-allowed select-none"
                                >
                                    {prevDay}
                                </div>
                            );
                        })}

                        {/* Current Month Days */}
                        {Array.from({ length: daysInMonth }).map((_, i) => {
                            const dayNum = i + 1;
                            const selected = isSelected(dayNum);
                            const today = isToday(dayNum);

                            return (
                                <button
                                    key={`day-${dayNum}`}
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectDay(dayNum);
                                    }}
                                    className={`h-8 w-8 mx-auto rounded-lg flex items-center justify-center text-xs transition-all font-medium ${
                                        selected
                                            ? 'bg-site-accent text-slate-950 font-bold shadow-md shadow-site-accent/30 scale-105'
                                            : today
                                            ? 'border border-site-accent/50 text-site-accent hover:bg-site-accent/20'
                                            : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                                    }`}
                                >
                                    {dayNum}
                                </button>
                            );
                        })}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-800 text-xs">
                        <button
                            type="button"
                            onClick={handleClear}
                            className="text-slate-400 hover:text-white transition-colors"
                        >
                            Temizle
                        </button>
                        <button
                            type="button"
                            onClick={handleToday}
                            className="font-semibold text-site-accent hover:underline flex items-center gap-1"
                        >
                            <RotateCcw className="w-3 h-3" />
                            <span>Bugün</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
