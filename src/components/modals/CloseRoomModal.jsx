import { useState } from "react";
import { Lock } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Input from "../ui/Input";
import DatePicker from "../ui/DatePicker";
import { SECTIONS } from '../../config/sections';
import { todayStr } from "../../utils/dates";
import { useApp } from '../../hooks/useApp';
import { useToast } from "../../hooks/useToast";

const CloseRoomModal = ({ sectionId, onConfirm, onClose }) => {
  const { bookings, closures } = useApp();
  const { toast } = useToast();
  const section = SECTIONS[sectionId];

  const [dates, setDates] = useState({
    from: '',
    to: ''
  });
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Build booked ranges for this section only
  const bookedRanges = bookings
    .filter(b => (b.sections || []).includes(sectionId))  // filter bookings belonging to this section
    .map(b => ({ from: b.checkIn, to: b.checkOut }));  // convert booking shape into DatePicker shape

  // Build closed ranges for this section only - same idea
  const closedRanges = closures
    .filter(c => c.sectionId === sectionId)
    .map(c => ({ from: c.fromDate, to: c.untilDate }))

  const handleConfirm = async () => {
    const fromDate = dates.from;
    const untilDate = dates.to || dates.from;

    if (!fromDate) {
      setError('Please select a closure period.');
      return;
    }
    if (untilDate < fromDate) {
      setError('Please select an until date that is on or after the from date.');
      return;
    };
    setLoading(true);
    setError('');

    const result = await onConfirm(sectionId, fromDate, untilDate, reason );
    setLoading(false);

    if (result?.success) {
      toast.success('Section closed.');
    } else {
      toast.error(result?.error || 'Failed to close section.');
      setError(result.error || 'Failed to close section.');
    }
  };

  return (
    <Modal 
      title={`Close — ${section?.label || sectionId}`} 
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-muted leading-relaxed">
          Closing a section will mark it as unavailable for bookings.
          Use this for privacy, maintenance or other reasons.
          You can reopen it any time from the availability board.
        </p>

        <DatePicker
          mode="range"
          label="Closure Period *"
          rangeType="closure"
          value={dates}
          onChange={setDates}
          minDate={todayStr()}
          bookedRanges={bookedRanges}
          closedRanges={closedRanges}
        />

        <Input 
          label="Reason (optional)"
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="e.g. Privacy for guests, maintenance..."
        />

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="warning" onClick={handleConfirm} disabled={loading}>
            <Lock size={14} />
            {loading ? 'Closing...' : 'Close section'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default CloseRoomModal;