import React, { useEffect, useRef, useState } from 'react'
import {
  Layers,
  Upload,
  Download,
} from 'lucide-react'
import {
  MapContainer,
  TileLayer,
  FeatureGroup,
  useMap,
} from 'react-leaflet'
import { EditControl } from 'react-leaflet-draw'
import L from 'leaflet'
import 'leaflet-draw'
import 'leaflet-control-geocoder'
import type { MarkGeocodeEvent } from 'leaflet-control-geocoder/dist/control'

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
  const mapRef = useRef<L.Map | null>(null)
  const featureGroupRef = useRef<L.FeatureGroup>(null)

  const toggleMeasurements = () => {
    setMeasurementsVisible(!measurementsVisible)
  }

  const toggleAreaType = () => {
    setAreaType(areaType === 'usable' ? 'not-usable' : 'usable')
  }

  const SearchControl = () => {
    const map = useMap()
    useEffect(() => {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore - missing types from library
      const geocoder = L.Control.geocoder({ defaultMarkGeocode: true })
        .on('markgeocode', function (e: MarkGeocodeEvent) {
          const bbox = e.geocode.bbox
          const bounds = L.latLngBounds(bbox)
          map.fitBounds(bounds)
        })
        .addTo(map)
      return () => {
        map.removeControl(geocoder)
      }
    }, [map])
    return null
  }

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={[51.505, -0.09]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        whenCreated={(map) => {
          mapRef.current = map
        }}
      >
        <TileLayer
          attribution="&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FeatureGroup ref={featureGroupRef}>
          <EditControl position="topright" draw={{ rectangle: false, circle: false, marker: false, circlemarker: false }} />
        </FeatureGroup>
        <SearchControl />
      </MapContainer>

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
