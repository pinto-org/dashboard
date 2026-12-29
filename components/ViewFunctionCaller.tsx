import React, { useState, useMemo } from 'react';
import { ethers } from 'ethers';
import contracts from '../lib/contracts';

const beanstalkAbi = require('../contracts/abi/Beanstalk.json');

interface ABIInput {
  name: string;
  type: string;
  internalType?: string;
  components?: ABIInput[];
}

interface ABIFunction {
  name: string;
  type: string;
  stateMutability: string;
  inputs: ABIInput[];
  outputs: ABIInput[];
}

const ViewFunctionCaller: React.FC<{ title?: string }> = ({ title = 'View Functions' }) => {
  const [selectedFunction, setSelectedFunction] = useState<string>('');
  const [inputValues, setInputValues] = useState<{ [key: string]: string }>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Extract all view/pure functions from the ABI
  const viewFunctions = useMemo(() => {
    return (beanstalkAbi as ABIFunction[])
      .filter(
        (item) =>
          item.type === 'function' &&
          (item.stateMutability === 'view' || item.stateMutability === 'pure')
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const selectedFunctionABI = useMemo(() => {
    return viewFunctions.find((f) => f.name === selectedFunction);
  }, [selectedFunction, viewFunctions]);

  const handleFunctionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedFunction(e.target.value);
    setInputValues({});
    setResult(null);
    setError(null);
  };

  const handleInputChange = (inputName: string, value: string) => {
    setInputValues((prev) => ({
      ...prev,
      [inputName]: value,
    }));
  };

  const parseInputValue = (value: string, type: string): any => {
    try {
      // Handle arrays
      if (type.includes('[]')) {
        const parsed = JSON.parse(value);
        if (!Array.isArray(parsed)) {
          throw new Error('Expected array');
        }
        return parsed;
      }

      // Handle tuples/structs
      if (type === 'tuple') {
        return JSON.parse(value);
      }

      // Handle addresses
      if (type === 'address') {
        if (!ethers.utils.isAddress(value)) {
          throw new Error('Invalid address');
        }
        return value;
      }

      // Handle numbers
      if (type.startsWith('uint') || type.startsWith('int')) {
        // If it's a large number, parse as BigNumber
        if (value.includes('.')) {
          // Handle decimals - assume 18 decimals by default
          return ethers.utils.parseUnits(value, 18);
        }
        return ethers.BigNumber.from(value);
      }

      // Handle booleans
      if (type === 'bool') {
        return value.toLowerCase() === 'true';
      }

      // Handle bytes
      if (type.startsWith('bytes')) {
        return value;
      }

      // Default: return as string
      return value;
    } catch (err) {
      throw new Error(`Failed to parse ${type}: ${err}`);
    }
  };

  const formatOutput = (value: any, output: ABIInput): string => {
    try {
      // Handle BigNumber
      if (ethers.BigNumber.isBigNumber(value)) {
        return value.toString();
      }

      // Handle arrays
      if (Array.isArray(value)) {
        return JSON.stringify(value, null, 2);
      }

      // Handle objects/tuples
      if (typeof value === 'object' && value !== null) {
        // Try to format as readable object
        const formatted: any = {};
        Object.keys(value).forEach((key) => {
          if (isNaN(Number(key))) {
            // Only include named keys
            formatted[key] = ethers.BigNumber.isBigNumber(value[key])
              ? value[key].toString()
              : value[key];
          }
        });
        return JSON.stringify(formatted, null, 2);
      }

      return String(value);
    } catch (err) {
      return String(value);
    }
  };

  const callFunction = async () => {
    if (!selectedFunctionABI) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // Parse all inputs
      const args = selectedFunctionABI.inputs.map((input) => {
        const value = inputValues[input.name] || '';
        return parseInputValue(value, input.type);
      });

      // Call the function
      const contract = contracts.beanstalk as ethers.Contract;
      const functionResult = await contract[selectedFunction](...args);

      setResult(functionResult);
    } catch (err: any) {
      setError(err.message || 'Failed to call function');
      console.error('Function call error:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (input: ABIInput) => {
    const placeholder = getPlaceholder(input.type);

    return (
      <div key={input.name}>
        <label className="block text-xs text-gray-400 mb-1">
          <span className="font-medium text-gray-300">{input.name}</span> ({input.type})
        </label>
        <input
          type="text"
          value={inputValues[input.name] || ''}
          onChange={(e) => handleInputChange(input.name, e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white font-mono text-sm focus:outline-none focus:border-blue-500"
        />
      </div>
    );
  };

  const getPlaceholder = (type: string): string => {
    if (type === 'address') return '0x...';
    if (type.startsWith('uint') || type.startsWith('int')) return '123';
    if (type === 'bool') return 'true or false';
    if (type.startsWith('bytes')) return '0x...';
    if (type.includes('[]')) return '["item1", "item2"]';
    if (type === 'tuple') return '{"field1": "value1"}';
    return 'value';
  };

  return (
    <div className="bg-gray-800 border border-gray-700 rounded p-4">
      <h2 className="text-lg font-semibold mb-4">{title}</h2>
      <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Select Function
        </label>
        <select
          value={selectedFunction}
          onChange={handleFunctionChange}
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
        >
          <option value="">-- Select a view function --</option>
          {viewFunctions.map((func) => (
            <option key={func.name} value={func.name}>
              {func.name}
              {func.inputs.length > 0 ? ` (${func.inputs.length} params)` : ' (no params)'}
            </option>
          ))}
        </select>
      </div>

      {selectedFunctionABI && (
        <div className="space-y-4">
          {selectedFunctionABI.inputs.length > 0 && (
            <div className="bg-gray-800 border border-gray-700 rounded p-4 space-y-3">
              <h3 className="text-sm font-medium text-gray-300">Input Parameters</h3>
              {selectedFunctionABI.inputs.map((input) => renderInput(input))}
            </div>
          )}

          <button
            onClick={callFunction}
            disabled={loading}
            className={`px-4 py-2 rounded font-medium ${
              loading
                ? 'bg-gray-600 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            } text-white`}
          >
            {loading ? 'Calling...' : 'Call Function'}
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-900/30 border border-red-700 rounded p-4 text-red-200">
          <strong>Error:</strong> {error}
        </div>
      )}

      {result !== null && selectedFunctionABI && (
        <div className="bg-green-900/30 border border-green-700 rounded p-4">
          <h3 className="text-sm font-medium text-green-300 mb-2">Result</h3>
          {selectedFunctionABI.outputs.length === 1 ? (
            <pre className="bg-gray-800 border border-gray-700 rounded p-3 overflow-auto text-sm text-gray-200">
              {formatOutput(result, selectedFunctionABI.outputs[0])}
            </pre>
          ) : (
            <div className="space-y-2">
              {selectedFunctionABI.outputs.map((output, index) => (
                <div key={index}>
                  <div className="text-sm text-gray-400 mb-1">
                    {output.name || `Output ${index}`} ({output.type})
                  </div>
                  <pre className="bg-gray-800 border border-gray-700 rounded p-3 overflow-auto text-sm text-gray-200">
                    {formatOutput(
                      Array.isArray(result) ? result[index] : result[output.name],
                      output
                    )}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};

export default ViewFunctionCaller;
