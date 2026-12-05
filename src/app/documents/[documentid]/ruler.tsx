import {FaCaretDown} from "react-icons/fa";
import { useEffect, useState,useRef } from "react";

const markers = Array.from({ length: 83 }, (_, i) => i);
const DOCUMENT_WIDTH = 816;

export const Ruler = () => {
  const [leftMargin, setLeftMargin] = useState(56);
  const [rightMargin, setRightMargin] = useState(56);
  const [rulerWidth, setRulerWidth] = useState(DOCUMENT_WIDTH);

  const [isDraggingLeft, setIsDraggingLeft] = useState(false);
  const [isDraggingRight, setIsDraggingRight] = useState(false);

  const rulerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ruler = rulerRef.current;
    if (!ruler) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) {
        setRulerWidth(entry.contentRect.width);
      }
    });
    observer.observe(ruler);
    return () => observer.disconnect();
  }, []);

  const handleLeftPointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingLeft(true);
  };

  const handleRightPointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingRight(true);
  };

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if ((isDraggingLeft || isDraggingRight) && rulerRef.current) {
      const container = rulerRef.current.querySelector("#ruler-container");
      if (container) {
        const containerRect = container.getBoundingClientRect();
        const relativeX = e.clientX - containerRect.left;
        const documentPosition = relativeX * DOCUMENT_WIDTH / rulerWidth;
        const rawPosition = Math.max(0, Math.min(documentPosition, DOCUMENT_WIDTH));

        if(isDraggingLeft){
          const maxLeftPosition = DOCUMENT_WIDTH - rightMargin - 100;
          const newLeftPosition = Math.min(rawPosition, maxLeftPosition);
          setLeftMargin(newLeftPosition);
        }else if(isDraggingRight){
          const maxRightPosition = DOCUMENT_WIDTH - leftMargin + 100;
          const newRightPosition = Math.max(DOCUMENT_WIDTH - rawPosition, 0);
          const constrainedRightPosition = Math.min(newRightPosition, maxRightPosition);
          setRightMargin(constrainedRightPosition);
        }
      }
    }
  };

  const handlePointerUp: React.PointerEventHandler<HTMLDivElement> = () => {
    setIsDraggingLeft(false);
    setIsDraggingRight(false);
  }; 
  const handleLeftPointerDoubleClick: React.MouseEventHandler<HTMLDivElement> = () => {
    setLeftMargin(56);
  }
  const handleRightPointerDoubleClick: React.MouseEventHandler<HTMLDivElement> = () => {
    setRightMargin(56);
  }

  return (
    <div 
      ref={rulerRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    className="mx-auto flex h-6 w-full max-w-[816px] select-none items-end relative border-b border-gray-300 print:hidden">
      <div
        id="ruler-container"
        className="h-full w-full relative"
      >
        <Marker
          position={leftMargin}
          isLeft={true}
          isDragging={isDraggingLeft}
          onPointerDown={handleLeftPointerDown}
          onDoubleClick={handleLeftPointerDoubleClick}
          rulerWidth={rulerWidth}
        />
        <Marker
          position={rightMargin}
          isLeft={false}
          isDragging={isDraggingRight}
          onPointerDown={handleRightPointerDown}
          onDoubleClick={handleRightPointerDoubleClick}
          rulerWidth={rulerWidth}
        />
        <div className="absolute inset-x-0 bottom-0 h-full">
          <div className="relative h-full w-full">
            {markers.map((marker) => {
              const position = (marker * DOCUMENT_WIDTH) / 82;
              const isMajor = marker % 10 === 0;

              return (
                <div
                  key={marker}
                  className="absolute bottom-0"
                  style={{ left: `${(position * rulerWidth) / DOCUMENT_WIDTH}px` }}
                >
                  {isMajor ? (
                    <>
                      <div className="absolute bottom-0 w-px h-3 bg-neutral-500" />
                      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-neutral-500">
                        {marker / 10 + 1}
                      </span>
                    </>
                  ) : (
                    <div className="absolute bottom-0 w-px h-1.5 bg-neutral-400" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface MarkerProps{
    position:number;
    isLeft:boolean;
    isDragging:boolean;
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
    onDoubleClick: (e: React.MouseEvent<HTMLDivElement>) => void;
    rulerWidth:number;
}

const Marker=({
  position,
  isLeft,
  isDragging,
  onPointerDown,
  onDoubleClick,
  rulerWidth,
}:MarkerProps)=>{
  return(
    <div
      className="absolute top-0 z-[5] h-full w-6 touch-none cursor-ew-resize"
      style={{[isLeft?"left":"right"]: `${(position * rulerWidth) / DOCUMENT_WIDTH}px`}}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
    <FaCaretDown className="absolute top-0 left-1/2 transform -translate-x-1/2  fill-blue-500" />
    <div 
      className="absolute left-1/2 top-4 transform -translate-x-1/2 duration-150"
      style={{
        height:"100vh",
        width:"2px",
        backgroundColor:"#3b82f6", 
        transform:"scaleX(0.5)",
        display:isDragging?"block":"none",
      }}
    />
    </div>
    

  )
}