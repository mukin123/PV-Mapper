import React from 'react';

interface RightPanelProps {
  currentStep: number;
}

const RightPanel: React.FC<RightPanelProps> = ({ currentStep }) => {
  const areaData = [
    {
      name: 'Area 1',
      totalPropertyArea: '50.48 ha (504755.3 m²)',
      usableArea: '49.76 ha (497638.1 m²)',
      nonUsableArea: '7117.3 m²',
    },
    {
      name: 'Area 2',
      totalPropertyArea: '25.24 ha (252377.65 m²)',
      usableArea: '24.88 ha (248819.05 m²)',
      nonUsableArea: '3558.6 m²',
    },
  ];

  // Calculate totals
  const totalArea = '75.72 ha (757132.95 m²)';
  const totalUsable = '74.64 ha (746457.15 m²)';
  const totalNonUsable = '10675.9 m²';

  return (
    <div className="w-64 bg-white p-4 rounded-lg shadow-md">
      <h2 className="text-lg font-semibold mb-4 text-gray-800">Step {currentStep} Details</h2>
      {currentStep === 1 && (
        <div>
          <h3 className="text-xl font-bold mb-2 text-gray-900">Areas Summary</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full bg-white border border-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 border-b">Category</th>
                  <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 border-b">Total Area</th>
                  <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 border-b">Usable Area</th>
                  <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 border-b">Non-Usable Area</th>
                  <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 border-b">Sum</th>
                </tr>
              </thead>
              <tbody>
                {/* Total Row */}
                <tr className="bg-gray-100">
                  <td className="px-4 py-2 text-sm font-medium text-gray-900 border-b">Total</td>
                  <td className="px-4 py-2 text-sm text-gray-700 border-b">{totalArea}</td>
                  <td className="px-4 py-2 text-sm text-gray-700 border-b">{totalUsable}</td>
                  <td className="px-4 py-2 text-sm text-gray-700 border-b">{totalNonUsable}</td>
                  <td className="px-4 py-2 text-sm text-gray-700 border-b">{totalArea}</td>
                </tr>
                
                {/* Area Rows */}
                {areaData.map((area, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-4 py-2 text-sm font-medium text-gray-900 border-b">{area.name}</td>
                    <td className="px-4 py-2 text-sm text-gray-700 border-b">{area.totalPropertyArea}</td>
                    <td className="px-4 py-2 text-sm text-gray-700 border-b">{area.usableArea}</td>
                    <td className="px-4 py-2 text-sm text-gray-700 border-b">{area.nonUsableArea}</td>
                    <td className="px-4 py-2 text-sm text-gray-700 border-b">{area.totalPropertyArea}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default RightPanel;
