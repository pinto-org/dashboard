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

const ViewFunctionCaller: React.FC = () => {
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
      const contract = contracts.beanstalk;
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
      <div key={input.name} style={{ marginBottom: '10px' }}>
        <label style={{ display: 'block', marginBottom: '4px' }}>
          <strong>{input.name}</strong> ({input.type})
        </label>
        <input
          type="text"
          value={inputValues[input.name] || ''}
          onChange={(e) => handleInputChange(input.name, e.target.value)}
          placeholder={placeholder}
          style={{
            width: '100%',
            padding: '8px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontFamily: 'monospace',
          }}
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
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h2>View Function Caller</h2>
      <p>Call any view function on the Beanstalk contract</p>

      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'block', marginBottom: '8px' }}>
          <strong>Select Function:</strong>
        </label>
        <select
          value={selectedFunction}
          onChange={handleFunctionChange}
          style={{
            width: '100%',
            padding: '10px',
            fontSize: '14px',
            border: '1px solid #ccc',
            borderRadius: '4px',
          }}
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
        <div>
          {selectedFunctionABI.inputs.length > 0 && (
            <div
              style={{
                marginBottom: '20px',
                padding: '15px',
                backgroundColor: '#f5f5f5',
                borderRadius: '4px',
              }}
            >
              <h3 style={{ marginTop: 0 }}>Input Parameters:</h3>
              {selectedFunctionABI.inputs.map((input) => renderInput(input))}
            </div>
          )}

          <button
            onClick={callFunction}
            disabled={loading}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: loading ? '#ccc' : '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Calling...' : 'Call Function'}
          </button>
        </div>
      )}

      {error && (
        <div
          style={{
            marginTop: '20px',
            padding: '15px',
            backgroundColor: '#ffebee',
            border: '1px solid #f44336',
            borderRadius: '4px',
            color: '#c62828',
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {result !== null && selectedFunctionABI && (
        <div
          style={{
            marginTop: '20px',
            padding: '15px',
            backgroundColor: '#e8f5e9',
            border: '1px solid #4caf50',
            borderRadius: '4px',
          }}
        >
          <h3 style={{ marginTop: 0 }}>Result:</h3>
          {selectedFunctionABI.outputs.length === 1 ? (
            <pre
              style={{
                backgroundColor: 'white',
                padding: '10px',
                borderRadius: '4px',
                overflow: 'auto',
              }}
            >
              {formatOutput(result, selectedFunctionABI.outputs[0])}
            </pre>
          ) : (
            selectedFunctionABI.outputs.map((output, index) => (
              <div key={index} style={{ marginBottom: '10px' }}>
                <strong>
                  {output.name || `Output ${index}`} ({output.type}):
                </strong>
                <pre
                  style={{
                    backgroundColor: 'white',
                    padding: '10px',
                    borderRadius: '4px',
                    overflow: 'auto',
                    marginTop: '5px',
                  }}
                >
                  {formatOutput(
                    Array.isArray(result) ? result[index] : result[output.name],
                    output
                  )}
                </pre>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default ViewFunctionCaller;
