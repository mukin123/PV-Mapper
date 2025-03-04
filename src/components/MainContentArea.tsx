import React, { useState } from 'react'
import {
  Edit,
  Circle,
  Square,
  Layers,
  Upload,
  Download,
} from 'lucide-react'

interface MainContentAreaProps {
  currentStep: number
  onCompleteStep: (step: number) => void
}

interface MapViewProps {
  onCompleteStep: (step: number) => void
}

const MapView: React.FC<MapViewProps> = ({ onCompleteStep }) => {
  const [measurementsVisible, setMeasurementsVisible] = useState(false)
  const [areaType, setAreaType] = useState<'usable' | 'not-usable'>('usable')

  const toggleMeasurements = () => {
    setMeasurementsVisible(!measurementsVisible)
  }

  const toggleAreaType = () => {
    setAreaType(areaType === 'usable' ? 'not-usable' : 'usable')
  }

  return (
    <div className="relative h-full w-full">
      <img
        src="https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=2864&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8A%3D%3D"
        alt="Placeholder Map"
        className="object-cover w-full h-full"
      />
      <div className="absolute top-4 left-4 z-10">
        <input
          type="text"
          placeholder="Search location..."
          className="px-4 py-2 rounded-md shadow-md"
        />
      </div>
      {/* Drawing Tools */}
      <div className="absolute top-4 right-4 z-10 space-x-2">
        <button className="bg-white p-2 rounded-full shadow-md">
          <Edit size={20} />
        </button>
        <button className="bg-white p-2 rounded-full shadow-md">
          <Circle size={20} />
        </button>
        <button className="bg-white p-2 rounded-full shadow-md">
          <Square size={20} />
        </button>
      </div>

      {/* New Functionality Buttons */}
      <div className="absolute bottom-4 left-4 z-10 space-x-2 flex items-center">
        <button className="bg-white p-1 rounded-md shadow-md text-sm">
          <Layers size={16} className="inline mr-1" />
          Layers
        </button>
        <button className="bg-white p-1 rounded-md shadow-md text-sm">
          <Upload size={16} className="inline mr-1" />
          Import
        </button>
        <button className="bg-white p-1 rounded-md shadow-md text-sm">
          <Download size={16} className="inline mr-1" />
          Export
        </button>
        <button className="bg-white p-1 rounded-md shadow-md text-sm">
          Zoom to fit
        </button>
        <button
          className={`p-1 rounded-md shadow-md text-sm ${
            measurementsVisible ? 'bg-blue-500 text-white' : 'bg-white'
          }`}
          onClick={toggleMeasurements}
        >
          <span className="sr-only">
            {measurementsVisible ? 'Hide' : 'Show'} Measurements
          </span>
          {measurementsVisible ? 'Hide' : 'Show'}
        </button>
        <button
          className={`p-1 rounded-md shadow-md text-sm ${
            areaType === 'usable' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
          }`}
          onClick={toggleAreaType}
        >
          <span className="sr-only">
            {areaType === 'usable' ? 'Usable' : 'Not-usable'} Area
          </span>
          {areaType === 'usable' ? 'Usable' : 'Not-U.'}
        </button>
      </div>

      {/* Sample Polygon */}
      <div
        className="absolute z-0"
        style={{
          top: '30%',
          left: '30%',
          width: '40%',
          height: '40%',
          clipPath:
            'polygon(20% 0%, 80% 10%, 100% 60%, 70% 90%, 10% 70%)',
          backgroundColor: 'rgba(255, 0, 0, 0.3)', // Semi-transparent red
          border: '2px solid red',
        }}
      ></div>
      <div className="absolute bottom-4 right-4 z-10">
        <button
          className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded"
          onClick={() => onCompleteStep(1)}
        >
          Complete Step 1
        </button>
      </div>
    </div>
  )
}

const StepContent: React.FC<{ currentStep: number; onCompleteStep: (step: number) => void }> = ({ currentStep, onCompleteStep }) => {
    return (
        <div className="relative h-full">
            {(() => {
                switch (currentStep) {
                    case 1:
                        return <MapView onCompleteStep={onCompleteStep} />;
                    case 2:
                        return (
                            <div className="relative h-full">
                                <h2 className="text-2xl font-semibold mb-4">Equipment Selection</h2>
                                <p>This is where you'll select PV panels, inverters, and support structures.</p>
                                <button className="absolute bottom-4 right-4 bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded" onClick={() => onCompleteStep(2)}>
                                    Complete Step 2
                                </button>
                            </div>
                        );
                    case 3:
                        return (
                            <div className="relative h-full">
                                <h2 className="text-2xl font-semibold mb-4">Capacity Calculation</h2>
                                <p>Select date and time for shading calculations.</p>
                                <button className="absolute bottom-4 right-4 bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded" onClick={() => onCompleteStep(3)}>
                                    Complete Step 3
                                </button>
                            </div>
                        );
                    case 4:
                        return (
                            <div className="relative h-full">
                                <h2 className="text-2xl font-semibold mb-4">Production Estimate</h2>
                                <p>Gather inputs for the NREL PVWATTS API.</p>
                                <button className="absolute bottom-4 right-4 bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded" onClick={() => onCompleteStep(4)}>
                                    Complete Step 4
                                </button>
                            </div>
                        );
                    case 5:
                        return (
                            <div className="relative h-full">
                                <h2 className="text-2xl font-semibold mb-4">Financial Analysis</h2>
                                <p>Enter CAPEX, OPEX, and calculate NPV, LCOE, and IRR.</p>
                                <button className="absolute bottom-4 right-4 bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded" onClick={() => onCompleteStep(5)}>
                                    Complete Step 5
                                </button>
                            </div>
                        );
                    default:
                        return null;
                }
            })()}
        </div>
    );
};

const MainContentArea: React.FC<MainContentAreaProps> = ({
  currentStep,
  onCompleteStep,
}) => {
  return (
    <div className="flex-1 p-4 overflow-auto">
      <StepContent currentStep={currentStep} onCompleteStep={onCompleteStep} />
    </div>
  )
}

export default MainContentArea
