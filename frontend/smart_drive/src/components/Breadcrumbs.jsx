import React from 'react';

const Breadcrumbs = ({ path, onNavigate }) => (
    <nav className="flex items-center text-sm text-gray-600 mb-4">
        {path.map((crumb, index) => (
            <React.Fragment key={crumb.id}>
                <span
                    className={`cursor-pointer ${index === path.length - 1 ? 'font-semibold text-gray-800' : 'hover:underline'}`}
                    onClick={() => onNavigate(crumb.id, index)}
                >
                    {crumb.name}
                </span>
                {index < path.length - 1 && <span className="mx-2">/</span>}
            </React.Fragment>
        ))}
    </nav>
);

export default Breadcrumbs;
