import { useState, useEffect, useCallback } from "react";
import { useApp } from "../../hooks/useApp";
import { SECTION_LIST } from "../../config/sections";
import { getSectionStatus, getNextBooking } from "../../services/bookingService";
import { getSectionClosure } from "../../services/closureService";
import AvailCard from "./AvailCard";
import CloseRoomModal from "../modals/CloseRoomModal";

const AvailabilityBoard = () => {
  const { bookings, closures, closeSection, reopenSection } = useApp();
  const [sectionData, setSectionData] = useState([]);
  const [closingSection, setClosingSection] = useState(null);

  const computeSectionData = useCallback(async () => {
    // load all SECTIONS data at once
    const results = await Promise.all(
      // for each section
      SECTION_LIST.map(async (section) => {
        const [{ status, booking }, nextBooking, closure ] = await Promise.all([
          getSectionStatus(section.id),
          getNextBooking(section.id),
          getSectionClosure(section.id)
        ]);

        // If the section has an active closure and is not occupied, override status to 'closed'
        const resolvedStatus = closure && status === 'available' ? 'closed' : status;

        return { ...section, status: resolvedStatus, booking, nextBooking, closure }
      })
    );

    setSectionData(results);
  }, [bookings, closures]);

  useEffect(() => {
    computeSectionData();
  }, [computeSectionData]);

  const handleReopen = async (closureId) => {
    await reopenSection(closureId);
  };

  const handleCloseConfirm = async (sectionId, fromDate, untilDate, reason) => {
    const result = await closeSection(sectionId, fromDate, untilDate, reason);
    if (result.success) setClosingSection(null)
    return result;
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {sectionData.map(section => (
          <AvailCard 
            key={section.id}
            sectionId={section.id}
            label={section.label}
            color={section.color}
            status={section.status}
            booking={section.booking}
            closure={section.closure}
            nextBooking={section.nextBooking}
            isTwoBed={section.id === 'two-bed'}
            onClose={() => setClosingSection(section.id)}
            onReopen={handleReopen}
          />
        ))}
      </div>

      {closingSection && (
        <CloseRoomModal 
          sectionId={closingSection}
          onConfirm={handleCloseConfirm}
          onClose={() => setClosingSection(null)}
        />
      )}
    </>
  )
}

export default AvailabilityBoard;