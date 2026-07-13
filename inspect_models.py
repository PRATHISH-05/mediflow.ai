import sys
import numpy

# Create dummy modules for numpy._core
import types
numpy_core = types.ModuleType('numpy._core')
numpy_core.multiarray = numpy.core.multiarray
numpy_core.umath = numpy.core.umath
numpy_core.numerictypes = numpy.core.numerictypes
sys.modules['numpy._core'] = numpy_core
sys.modules['numpy._core.multiarray'] = numpy.core.multiarray
sys.modules['numpy._core.umath'] = numpy.core.umath
sys.modules['numpy._core.numerictypes'] = numpy.core.numerictypes

# Now let's try to unpickle using standard pickle
import pickle

def inspect_pickle(filepath):
    print(f"\n=== Inspecting: {filepath} ===")
    try:
        try:
            import joblib
            obj = joblib.load(filepath)
            print("(Loaded via joblib)")
        except Exception:
            with open(filepath, 'rb') as f:
                obj = pickle.load(f)
            print("(Loaded via pickle)")
        print("Type:", type(obj))
        if hasattr(obj, "feature_names_in_"):
            print("Feature names in:", obj.feature_names_in_)
        elif hasattr(obj, "get_feature_names_out"):
            try:
                print("Feature names out:", obj.get_feature_names_out())
            except Exception as e:
                print("Error getting features out:", e)
        if hasattr(obj, "transformers_"):
            print("Transformers:", obj.transformers_)
            for name, trans, cols in obj.transformers_:
                print(f"  Transformer '{name}' for columns {cols}: {type(trans)}")
                if hasattr(trans, "categories_"):
                    print("    Categories:", trans.categories_)
        
        # Check if it has predict or transform
        if hasattr(obj, "predict"):
            print("Has predict method: Yes")
        if hasattr(obj, "transform"):
            print("Has transform method: Yes")
            
    except Exception as e:
        print("Error reading pickle:", e)

inspect_pickle("ml_models/diabetes_model.pkl")
inspect_pickle("ml_models/heart_model.pkl")
inspect_pickle("ml_models/heart_features.pkl")
inspect_pickle("ml_models/preprocessor (1).pkl")
