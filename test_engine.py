import unittest
from local_engine import analyze,plan
class Engine(unittest.TestCase):
 def base(self):return dict(as_of='2027-01-10',year=2027,logs=[],targets={'km':100})
 def row(self,p,t):return next(x for x in analyze(p)['metrics'] if x['type']==t)
 def test_no_data(self):self.assertIsNone(self.row(self.base(),'km')['annual']['value'])
 def test_zero(self):p=self.base();p['logs']=[dict(type='km',date='2027-01-10',value=0)];self.assertEqual(self.row(p,'km')['annual']['value'],0)
 def test_progress(self):p=self.base();p['logs']=[dict(type='km',date='2027-01-10',value=15)];self.assertEqual(self.row(p,'km')['progress_percent'],15)
 def test_duplicate(self):p=self.base();p['logs']=[dict(type='sleep',date='2027-01-10',value=x) for x in (4,8)];self.assertEqual(self.row(p,'sleep')['annual']['value'],8)
 def test_future(self):p=self.base();p['logs']=[dict(type='km',date='2027-01-11',value=15)];self.assertIsNone(self.row(p,'km')['annual']['value'])
 def test_bad_date(self):p=self.base();p['logs']=[dict(type='km',date='2027-02-30',value=1)];self.assertRaises(ValueError,analyze,p)
 def test_bad_value(self):p=self.base();p['logs']=[dict(type='sleep',date='2027-01-10',value=25)];self.assertRaises(ValueError,analyze,p)
 def test_bad_bool(self):p=self.base();p['logs']=[dict(type='km',date='2027-01-10',value=True)];self.assertRaises(ValueError,analyze,p)
 def test_previous_week(self):p=self.base();p['logs']=[dict(type='km',date='2027-01-03',value=7)];self.assertEqual(self.row(p,'km')['previous_7_days']['value'],7)
 def test_coverage(self):p=self.base();p['logs']=[dict(type='km',date='2027-01-10',value=x) for x in (4,8)];self.assertEqual(self.row(p,'km')['last_7_days']['days_recorded'],1)
 def test_plan(self):r=plan(dict(as_of='2027-01-10',has_focus=False,milestones=[dict(index=1,date='2027-01-12',closed=False),dict(index=2,date='2027-01-01',closed=False),dict(index=3,date='2027-01-11',closed=True)]));self.assertEqual(r['next'],[{'index':1,'days':2}]);self.assertEqual(r['overdue'],[2])
 def test_connections_minimum(self):
  p=self.base();p['logs']=[dict(type=t,date='2027-01-10',value=1) for t in ('sleep','km')]
  c=analyze(p)['connections'][0];self.assertEqual(c['paired_days'],1);self.assertIsNone(c['correlation'])
if __name__=='__main__':unittest.main()
