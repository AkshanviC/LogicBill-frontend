import React from "react";

type listElement = {
    route: string,
    title: string
}
type DropdownProps = {
    dropdownRef: React.RefObject<HTMLDivElement | null>;
    setDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
    dropdownOpen: boolean;
    navigate: (path: string) => void;
    list: listElement[];
    titleType: string
};

export default function Dropdown({ dropdownRef, setDropdownOpen, dropdownOpen, navigate, list, titleType }: DropdownProps) {
    return (
        <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
            <button
                className="il-btn il-btn-primary"
                onClick={() => setDropdownOpen((prev: boolean) => !prev)}
            >
                {titleType} ▾
            </button>

            {dropdownOpen && (
                <div style={{
                    position: 'absolute',
                    top: '110%',
                    left: 0,
                    background: '#fff',
                    border: '1px solid #e0e0e0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    minWidth: '160px',
                    zIndex: 1000,
                    overflow: 'hidden',
                }}>
                    {list.map((data: listElement) => <div
                        key={data?.title}
                        onClick={() => { navigate(data?.route); setDropdownOpen(false); }}
                        style={{ padding: '10px 16px', cursor: 'pointer', fontSize: '14px', color: 'black' }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#3b81fa')}
                        onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
                    >
                        {data.title}
                    </div>)}

                </div>
            )}
        </div>
    )
}